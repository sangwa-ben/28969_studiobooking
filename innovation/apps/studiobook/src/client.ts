interface PackageItem {
  id: number;
  label: string;
  description: string;
  duration_minutes: number;
  price: number;
}

interface Booking {
  booking_id: number;
  booking_type: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  customer_notes: string;
  package_name: string;
  package_price: number;
  deposit_amount: number;
  total_paid: number;
  balance_due: number;
  start_at: string;
  status: string;
  has_payment_proof: boolean | string;
  [key: string]: any;
}

interface Client {
  id: number;
  label: string;
  email: string;
  phone?: string;
}

const select = (selector: string): any => document.querySelector(selector);
const selectAll = (selector: string): HTMLElement[] => Array.from(document.querySelectorAll<HTMLElement>(selector));

const bookingPage = select("#bookingPage");
const adminPage = select("#adminPage");
const bookTab = select("#bookTab");
const adminTab = select("#adminTab");
const packagesElement = select("#packages");
const dateInput = select("#bookingDate");
const timeSelect = select("#bookingTime");
const bookingForm = select("#bookingForm");
const bookingButton = select("#bookButton");
const bookingMessage = select("#message");
const bookingPaymentNotice = select("#bookingPaymentNotice");
const paymentProofInput = select("#paymentProof");
const paymentForm = select("#paymentForm");
const paymentMessage = select("#paymentMessage");
const adminLoginForm = select("#adminLoginForm");
const adminLoginPanel = select("#adminLoginPanel");
const adminDashboard = select("#adminDashboard");
const adminMessage = select("#adminMessage");
const adminSessionMessage = select("#adminSessionMessage");
const clientForm = select("#clientForm");
const clientMessage = select("#clientMessage");
const packageForm = select("#packageForm");
const packageMessage = select("#packageMessage");
const cancelDialog = select("#cancelDialog");
const cancelDialogBody = select("#cancelDialogBody");
const cancelKeepDepositBtn = select("#cancelKeepDepositBtn");
const cancelRefundBtn = select("#cancelRefundBtn");
const cancelDismissBtn = select("#cancelDismissBtn");
let selectedService: "PHOTO_SESSION" | "STUDIO_RENTAL" = "PHOTO_SESSION";
let selectedPackage: PackageItem | null = null;
let packages: PackageItem[] = [];
let bookings: Booking[] = [];
let clients: Client[] = [];
let availabilityRequest = 0;
let adminExpiryTimer: ReturnType<typeof setTimeout> | null = null;
let pendingCancelAction: { bookingId: number; button: HTMLButtonElement } | null = null;

function formatMoney(value) {
  const amount = Number(value);
  return `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(
    Number.isFinite(amount) ? amount : 0,
  )} RWF`;
}

function showAdminMessage(text, isError = false) {
  const target = adminDashboard.hidden ? adminMessage : adminSessionMessage;
  showMessage(target, text, isError);
}

async function approveBooking(bookingId, button) {
  if (!confirm("Confirm that you checked the screenshot and the 50% deposit was received?")) return;
  button.disabled = true;
  showMessage(adminSessionMessage, "");
  try {
    const response = await fetch("/api/admin/bookings/approve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ booking_id: bookingId }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Couldn't approve this deposit.");
    await loadAdminData();
    showMessage(adminSessionMessage, `Booking #${bookingId} approved and confirmed.`);
  } catch (error) {
    button.disabled = false;
    showAdminMessage(error.message, true);
  }
}

async function completeBooking(bookingId, button) {
  if (!confirm("Mark this booking as completed?")) return;
  button.disabled = true;
  showMessage(adminSessionMessage, "");
  try {
    const response = await fetch("/api/admin/bookings/complete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ booking_id: bookingId }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Couldn't complete this booking.");
    await loadAdminData();
    showMessage(adminSessionMessage, `Booking #${bookingId} marked as completed.`);
  } catch (error) {
    button.disabled = false;
    showAdminMessage(error.message, true);
  }
}

function formatDuration(minutes) {
  const hours = Number(minutes) / 60;
  return Number.isInteger(hours)
    ? `${hours} hour${hours === 1 ? "" : "s"}`
    : `${minutes} minutes`;
}

function formatDateTime(value) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(parsed);
}

function localDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function showMessage(element, text, isError = false) {
  element.textContent = text;
  element.classList.toggle("error", isError);
}

function renderPackages() {
  packagesElement.replaceChildren();
  if (packages.length === 0) {
    const empty = document.createElement("p");
    empty.className = "notice";
    empty.textContent = "No packages are available right now. Please contact the studio.";
    packagesElement.append(empty);
    selectedPackage = null;
    updateSummary();
    return;
  }

  if (!packages.some((item) => String(item.id) === String(selectedPackage?.id))) {
    selectedPackage = packages[0];
  }
  for (const item of packages) {
    const button = document.createElement("button");
    button.className = `package${String(item.id) === String(selectedPackage.id) ? " active" : ""}`;
    button.type = "button";
    button.dataset.packageId = String(item.id);

    const name = document.createElement("strong");
    name.textContent = `${item.label} · ${formatDuration(item.duration_minutes)}`;
    const description = document.createElement("span");
    description.className = "muted";
    description.textContent = item.description || "Studio session package";
    const price = document.createElement("span");
    price.className = "price";
    price.textContent = formatMoney(item.price);
    button.append(name, description, price);
    button.addEventListener("click", () => {
      selectedPackage = item;
      renderPackages();
      updateSummary();
      loadAvailableTimes();
    });
    packagesElement.append(button);
  }
  updateSummary();
}

function updateSummary() {
  const serviceName = selectedService === "PHOTO_SESSION" ? "Photoshoot" : "Studio Rental";
  const packageName = selectedPackage
    ? `${selectedPackage.label} · ${formatDuration(selectedPackage.duration_minutes)}`
    : "Choose a package";
  select("#summaryTitle").textContent = `${serviceName} · ${packageName}`;
  select("#total").textContent = selectedPackage
    ? formatMoney(selectedPackage.price)
    : "— RWF";
  const deposit = selectedPackage ? Math.ceil(Number(selectedPackage.price) / 2) : null;
  select("#depositAmount").textContent = deposit === null
    ? "— RWF"
    : formatMoney(deposit);
  select("#studioBalance").textContent = deposit === null
    ? "— RWF"
    : formatMoney(Number(selectedPackage.price) - deposit);

  const date = dateInput.value;
  const time = timeSelect.value;
  select("#summaryWhen").textContent = date && time
    ? `${date} · ${time}`
    : "Choose a date and available time";
  updateBookingButton();
}

function updateBookingButton() {
  const name = select("#customerName").value.trim();
  const phone = select("#customerPhone").value.trim();
  const email = select("#customerEmail").value.trim();
  const proof = paymentProofInput.files[0];
  const validProof = proof
    && ["image/jpeg", "image/png", "image/webp"].includes(proof.type)
    && proof.size > 0
    && proof.size <= 5 * 1024 * 1024;
  bookingButton.textContent = "SUBMIT FOR APPROVAL";
  bookingButton.disabled = !(
    selectedPackage
    && dateInput.value
    && timeSelect.value
    && name.split(/\s+/).length > 1
    && phone
    && email.includes("@")
    && validProof
  );
}

function setTimeChoices(times, placeholder) {
  timeSelect.replaceChildren(new Option(placeholder, ""));
  for (const time of times) {
    timeSelect.add(new Option(time, time));
  }
  timeSelect.disabled = times.length === 0;
}

async function loadAvailableTimes() {
  const request = ++availabilityRequest;
  const previous = timeSelect.value;
  const selectedDate = dateInput.value;
  if (!selectedPackage || !selectedDate) {
    setTimeChoices([], "Choose a package and date");
    updateSummary();
    return;
  }

  setTimeChoices([], "Checking availability…");
  const query = new URLSearchParams({
    date: selectedDate,
    duration_minutes: String(selectedPackage.duration_minutes),
  });
  try {
    const response = await fetch(`/api/availability?${query}`);
    const result = await response.json();
    if (request !== availabilityRequest) return;
    if (!response.ok) throw new Error(result.error || "Couldn't check availability.");
    setTimeChoices(result.available_times, "Choose an available time");
    if (result.available_times.includes(previous)) {
      timeSelect.value = previous;
    }
    const message = result.available_times.length
      ? `${result.available_times.length} available start times`
      : "No available times for this package on this date.";
    select("#availabilityMessage").textContent = message;
    updateSummary();
  } catch (error) {
    if (request !== availabilityRequest) return;
    setTimeChoices([], "Availability unavailable");
    select("#availabilityMessage").textContent = error.message;
    updateSummary();
  }
}

async function loadPackages() {
  try {
    const [healthResponse, optionsResponse] = await Promise.all([
      fetch("/api/health"),
      fetch("/api/options"),
    ]);
    if (!healthResponse.ok || !optionsResponse.ok) {
      throw new Error("The studio could not load its packages.");
    }
    const [health, options] = await Promise.all([
      healthResponse.json(),
      optionsResponse.json(),
    ]);
    updateBookingButton();
    packages = options.packages || [];
    const instructions = options.payment_instructions || {};
    select("#momoRecipient").textContent =
      instructions.recipient_name || "Benx Artistic";
    const accountParts = [];
    if (instructions.momo_number) accountParts.push(`MoMo: ${instructions.momo_number}`);
    if (instructions.merchant_code) accountParts.push(`Code: ${instructions.merchant_code}`);
    select("#momoAccount").textContent = accountParts.length
      ? ` (${accountParts.join(" · ")})`
      : " via mobile money";
    select("#connectionStatus").textContent =
      health.mode === "demo" || options.mode === "demo"
        ? "Demo mode · bookings reset when the server restarts"
        : "Studio packages are ready";
    renderPackages();
    await loadAvailableTimes();
  } catch (error) {
    select("#connectionStatus").textContent = error.message;
    updateBookingButton();
    packages = [];
    renderPackages();
  }
}

function clearAdminData() {
  bookings = [];
  clients = [];
  select("#bookingCount").textContent = "0 bookings";
  select("#monthIncome").textContent = "— RWF";
  select("#bookingRows").replaceChildren();
  select("#incomeRows").replaceChildren();
  select("#paymentRows").replaceChildren();
  select("#clientRows").replaceChildren();
  select("#packageRows").replaceChildren();
  select("#paymentBooking").replaceChildren(
    new Option("Choose a booking with a balance", ""),
  );
  showMessage(adminSessionMessage, "");
}

function setAdminAuthenticated(authenticated, expiresIn = 0) {
  if (adminExpiryTimer) {
    clearTimeout(adminExpiryTimer);
    adminExpiryTimer = null;
  }
  adminLoginPanel.hidden = authenticated;
  adminDashboard.hidden = !authenticated;
  if (!authenticated) {
    clearAdminData();
    return;
  }
  adminExpiryTimer = setTimeout(() => {
    setAdminAuthenticated(false);
    showMessage(adminMessage, "Your admin session expired. Sign in again.", true);
  }, Math.max(1, expiresIn) * 1000);
}

function addCell(row, value, className = "") {
  const cell = document.createElement("td");
  cell.textContent = value ?? "";
  if (className) cell.className = className;
  row.append(cell);
  return cell;
}

function renderBookings() {
  const target = select("#bookingRows");
  target.replaceChildren();
  select("#bookingCount").textContent =
    `${bookings.length} booking${bookings.length === 1 ? "" : "s"}`;
  if (!bookings.length) {
    const row = document.createElement("tr");
    const cell = addCell(row, "There are no bookings yet.");
    cell.colSpan = 7;
    cell.className = "empty";
    target.append(row);
    return;
  }

  for (const booking of bookings) {
    const row = document.createElement("tr");
    const customerCell = addCell(row, booking.customer_name || booking.client_name, "customer-cell");
    const contactLine = [booking.customer_email, booking.customer_phone].filter(Boolean).join(" · ");
    if (contactLine) {
      const contactMeta = document.createElement("span");
      contactMeta.className = "cell-meta";
      contactMeta.textContent = contactLine;
      customerCell.append(contactMeta);
    }
    if (booking.customer_notes) {
      const noteMeta = document.createElement("span");
      noteMeta.className = "cell-meta";
      noteMeta.textContent = `Note: ${booking.customer_notes}`;
      customerCell.append(noteMeta);
    }

    addCell(row, booking.booking_type === "STUDIO_RENTAL" ? "Studio Rental" : "Photoshoot");
    addCell(row, formatDateTime(booking.start_at));
    addCell(row, booking.package_name);

    const paymentCell = addCell(row, formatMoney(booking.package_price), "payment-cell");
    const depositAmount = booking.deposit_amount ?? Math.ceil(Number(booking.package_price) / 2);
    const paidMeta = document.createElement("span");
    paidMeta.className = "cell-meta";
    paidMeta.textContent = `50% deposit: ${formatMoney(depositAmount)} · Paid: ${formatMoney(booking.total_paid)}`;
    const balanceMeta = document.createElement("span");
    balanceMeta.className = "cell-meta";
    balanceMeta.textContent = `Balance due: ${formatMoney(booking.balance_due)}`;
    paymentCell.append(paidMeta, balanceMeta);

    const statusText = (booking.status || "unknown").toLowerCase().replaceAll("_", " ");
    addCell(
      row,
      statusText,
      `status status-${(booking.status || "").toLowerCase()}`,
    );

    const action = document.createElement("td");
    if (booking.status === "CANCELLED" || booking.status === "COMPLETED") {
      action.textContent = "—";
    } else {
      const group = document.createElement("div");
      group.className = "action-group";
      const hasProof = booking.has_payment_proof === true || booking.has_payment_proof === "Y";
      if (booking.status === "PENDING_APPROVAL") {
        if (hasProof) {
          const proof = document.createElement("a");
          proof.className = "smallbtn";
          proof.href = `/api/admin/payment-proof?booking_id=${encodeURIComponent(booking.booking_id)}`;
          proof.target = "_blank";
          proof.rel = "noopener";
          proof.textContent = "View screenshot";
          group.append(proof);

          const approve = document.createElement("button");
          approve.className = "smallbtn";
          approve.type = "button";
          approve.textContent = "Approve deposit";
          approve.addEventListener("click", () => approveBooking(booking.booking_id, approve));
          group.append(approve);
        } else {
          const missingProof = document.createElement("span");
          missingProof.className = "cell-meta";
          missingProof.textContent = "No screenshot";
          group.append(missingProof);
        }
      } else if (booking.status === "CONFIRMED") {
        const complete = document.createElement("button");
        complete.className = "smallbtn";
        complete.type = "button";
        complete.textContent = "Complete";
        complete.addEventListener("click", () => completeBooking(booking.booking_id, complete));
        group.append(complete);
      }
      const cancel = document.createElement("button");
      cancel.className = "smallbtn";
      cancel.type = "button";
      cancel.textContent = "Cancel";
      cancel.addEventListener("click", () => requestCancelBooking(booking, cancel));
      group.append(cancel);
      action.append(group);
    }
    row.append(action);
    target.append(row);
  }

  const paymentBooking = select("#paymentBooking");
  const previous = paymentBooking.value;
  paymentBooking.replaceChildren(new Option("Choose a booking with a balance", ""));
  for (const booking of bookings.filter(
    (item) => !["CANCELLED", "PENDING_APPROVAL"].includes(item.status)
      && Number(item.balance_due) > 0,
  )) {
    const label = `#${booking.booking_id} · ${booking.customer_name || booking.client_name} · due ${formatMoney(booking.balance_due)}`;
    paymentBooking.add(new Option(label, String(booking.booking_id)));
  }
  if ([...paymentBooking.options].some((option) => option.value === previous)) {
    paymentBooking.value = previous;
  }
}

function renderFinancials(financials) {
  select("#monthIncome").textContent = formatMoney(financials.month_income);
  const incomeRows = select("#incomeRows");
  incomeRows.replaceChildren();
  if (!financials.monthly_income.length) {
    const row = document.createElement("tr");
    const cell = addCell(row, "No payments in the past six months.");
    cell.colSpan = 2;
    cell.className = "empty";
    incomeRows.append(row);
  } else {
    for (const item of financials.monthly_income) {
      const row = document.createElement("tr");
      addCell(row, new Intl.DateTimeFormat(undefined, {
        month: "long",
        year: "numeric",
      }).format(new Date(`${item.income_month}-01T00:00:00`)));
      addCell(row, formatMoney(item.total_income));
      incomeRows.append(row);
    }
  }

  const paymentRows = select("#paymentRows");
  paymentRows.replaceChildren();
  if (!financials.recent_payments.length) {
    const row = document.createElement("tr");
    const cell = addCell(row, "No payments have been recorded.");
    cell.colSpan = 5;
    cell.className = "empty";
    paymentRows.append(row);
    return;
  }
  for (const payment of financials.recent_payments) {
    const row = document.createElement("tr");
    addCell(row, payment.client_name);
    addCell(row, `#${payment.booking_id}`);
    addCell(row, formatMoney(payment.amount));
    addCell(row, payment.payment_method.replaceAll("_", " ").toLowerCase());
    addCell(row, formatDateTime(payment.paid_at));
    paymentRows.append(row);
  }
}

function renderClients() {
  const clientRows = select("#clientRows");
  clientRows.replaceChildren();
  if (!clients.length) {
    const row = document.createElement("tr");
    const cell = addCell(row, "No clients recorded yet.");
    cell.colSpan = 3;
    cell.className = "empty";
    clientRows.append(row);
    return;
  }
  for (const client of clients) {
    const row = document.createElement("tr");
    addCell(row, client.label);
    addCell(row, client.email);
    addCell(row, client.phone || "—");
    clientRows.append(row);
  }
}

function renderAdminPackages() {
  const packageRows = select("#packageRows");
  packageRows.replaceChildren();
  if (!packages.length) {
    const row = document.createElement("tr");
    const cell = addCell(row, "No active packages.");
    cell.colSpan = 4;
    cell.className = "empty";
    packageRows.append(row);
    return;
  }
  for (const pkg of packages) {
    const row = document.createElement("tr");
    addCell(row, pkg.label);
    addCell(row, formatDuration(pkg.duration_minutes));
    addCell(row, formatMoney(pkg.price));
    addCell(row, pkg.description || "—");
    packageRows.append(row);
  }
}

async function loadAdminData() {
  const sessionResponse = await fetch("/api/admin/session");
  if (!sessionResponse.ok) throw new Error("Couldn't check the admin session.");
  const session = await sessionResponse.json();
  if (!session.authenticated) {
    setAdminAuthenticated(false);
    return;
  }

  const [bookingsResponse, financialsResponse, clientsResponse, optionsResponse] = await Promise.all([
    fetch("/api/bookings"),
    fetch("/api/financials"),
    fetch("/api/clients"),
    fetch("/api/options"),
  ]);
  if (
    bookingsResponse.status === 401
    || financialsResponse.status === 401
    || clientsResponse.status === 401
  ) {
    setAdminAuthenticated(false);
    showMessage(adminMessage, "Your admin session expired. Sign in again.", true);
    return;
  }
  if (!bookingsResponse.ok || !financialsResponse.ok || !clientsResponse.ok) {
    throw new Error("Couldn't load admin data. Please try again.");
  }

  const [bookingData, financials, clientData, optionsData] = await Promise.all([
    bookingsResponse.json(),
    financialsResponse.json(),
    clientsResponse.json(),
    optionsResponse.ok ? optionsResponse.json() : Promise.resolve(null),
  ]);
  bookings = bookingData.bookings;
  clients = clientData.clients || [];
  if (optionsData && optionsData.packages) {
    packages = optionsData.packages;
    renderPackages();
  }
  setAdminAuthenticated(true, session.expires_in);
  renderBookings();
  renderFinancials(financials);
  renderClients();
  renderAdminPackages();
}

function requestCancelBooking(booking, button) {
  const paid = Number(booking.total_paid || 0);
  if (paid > 0 && typeof cancelDialog.showModal === "function") {
    pendingCancelAction = { bookingId: booking.booking_id, button };
    cancelDialogBody.textContent =
      `Booking #${booking.booking_id} (${booking.customer_name || booking.client_name}) has ${formatMoney(paid)} recorded in payments. Choose whether to retain the deposit or refund recorded payments.`;
    cancelDialog.showModal();
    return;
  }
  const message = paid > 0
    ? `Cancel this booking? ${formatMoney(paid)} in recorded payments will be retained unless refunded separately.`
    : "Cancel this booking? Its time will become available again.";
  if (!confirm(message)) return;
  cancelBooking(booking.booking_id, button, false);
}

async function cancelBooking(bookingId, button, refundDeposit = false) {
  button.disabled = true;
  showMessage(adminSessionMessage, "");
  try {
    const response = await fetch("/api/admin/bookings/cancel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ booking_id: bookingId, refund_deposit: refundDeposit }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Couldn't cancel this booking.");
    await loadAdminData();
    const msg = result.refunded_amount > 0
      ? `Booking #${bookingId} cancelled and ${formatMoney(result.refunded_amount)} refunded.`
      : `Booking #${bookingId} cancelled.`;
    showMessage(adminSessionMessage, msg);
  } catch (error) {
    button.disabled = false;
    showAdminMessage(error.message, true);
  }
}

function exportCsv() {
  const columns = [
    ["Reference", "booking_id"],
    ["Customer", "customer_name"],
    ["Email", "customer_email"],
    ["Phone", "customer_phone"],
    ["Service", "booking_type"],
    ["Date and time", "start_at"],
    ["Package", "package_name"],
    ["Amount RWF", "package_price"],
    ["Paid RWF", "total_paid"],
    ["Balance RWF", "balance_due"],
    ["Status", "status"],
  ];
  const csvEscape = (value) => {
    const text = String(value ?? "");
    const safeText = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
    return `"${safeText.replaceAll('"', '""')}"`;
  };
  const rows = [
    columns.map(([label]) => label),
    ...bookings.map((booking) => columns.map(([, key]) => booking[key])),
  ];
  const blob = new Blob(
    [rows.map((row) => row.map(csvEscape).join(",")).join("\r\n")],
    { type: "text/csv;charset=utf-8" },
  );
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "benx-artistic-bookings.csv";
  link.click();
  URL.revokeObjectURL(url);
}

bookTab.addEventListener("click", () => {
  bookingPage.hidden = false;
  adminPage.hidden = true;
  bookTab.classList.add("active");
  adminTab.classList.remove("active");
});

adminTab.addEventListener("click", async () => {
  bookingPage.hidden = true;
  adminPage.hidden = false;
  bookTab.classList.remove("active");
  adminTab.classList.add("active");
  showMessage(adminMessage, "");
  showMessage(adminSessionMessage, "");
  try {
    await loadAdminData();
  } catch (error) {
    showAdminMessage(error.message, true);
  }
});

selectAll(".choice").forEach((button) => {
  button.addEventListener("click", () => {
    selectedService = button.dataset.service === "STUDIO_RENTAL" ? "STUDIO_RENTAL" : "PHOTO_SESSION";
    selectAll(".choice").forEach((item) => {
      item.classList.toggle("active", item === button);
    });
    updateSummary();
  });
});

dateInput.min = localDateString(new Date());
dateInput.addEventListener("change", loadAvailableTimes);
timeSelect.addEventListener("change", updateSummary);
for (const selector of ["#customerName", "#customerPhone", "#customerEmail"]) {
  select(selector).addEventListener("input", updateBookingButton);
}
paymentProofInput.addEventListener("change", () => {
  const proof = paymentProofInput.files[0];
  if (proof && proof.size > 5 * 1024 * 1024) {
    showMessage(bookingMessage, "The payment screenshot must be smaller than 5 MB.", true);
  } else if (proof && !["image/jpeg", "image/png", "image/webp"].includes(proof.type)) {
    showMessage(bookingMessage, "Upload a JPG, PNG, or WEBP screenshot.", true);
  } else {
    showMessage(bookingMessage, "");
  }
  updateBookingButton();
});

function readPaymentProof(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => {
      if (typeof reader.result === "string") resolve({ data_url: reader.result });
      else reject(new Error("Couldn't read the payment screenshot."));
    });
    reader.addEventListener("error", () => reject(new Error("Couldn't read the payment screenshot.")));
    reader.readAsDataURL(file);
  });
}

bookingForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (bookingButton.disabled || !selectedPackage) return;
  bookingButton.disabled = true;
  showMessage(bookingMessage, "Saving your booking…");
  const data: Record<string, any> = Object.fromEntries(new FormData(bookingForm));
  data.booking_type = selectedService;
  data.package_id = selectedPackage.id;
  data.start_at = `${dateInput.value}T${timeSelect.value}`;
  try {
    data.payment_proof = await readPaymentProof(paymentProofInput.files[0]);
    const response = await fetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const result = await response.json();
    if (!response.ok) {
      if (response.status === 409) await loadAvailableTimes();
      throw new Error(result.error || "Couldn't save your booking.");
    }
    showMessage(
      bookingMessage,
      `Booking request #${result.booking_id} submitted. The studio will review your 50% deposit screenshot. Remaining balance: ${formatMoney(result.balance_due_at_studio)} at the studio after approval.`,
    );
    bookingForm.reset();
    await loadAvailableTimes();
  } catch (error) {
    showMessage(bookingMessage, error.message, true);
    await loadAvailableTimes();
  } finally {
    updateBookingButton();
  }
});

adminLoginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = adminLoginForm.querySelector('button[type="submit"]');
  button.disabled = true;
  showMessage(adminMessage, "");
  try {
    const response = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        password: new FormData(adminLoginForm).get("password"),
      }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Admin sign-in failed.");
    adminLoginForm.reset();
    await loadAdminData();
  } catch (error) {
    showMessage(adminMessage, error.message, true);
  } finally {
    button.disabled = false;
  }
});

select("#adminLogout").addEventListener("click", async () => {
  try {
    const response = await fetch("/api/admin/logout", { method: "POST" });
    if (!response.ok) throw new Error("Couldn't sign out. Please try again.");
    setAdminAuthenticated(false);
    showMessage(adminMessage, "You have signed out.");
  } catch (error) {
    showAdminMessage(error.message, true);
  }
});

select("#refreshAdmin").addEventListener("click", async () => {
  showMessage(adminSessionMessage, "");
  try {
    await loadAdminData();
    showMessage(adminSessionMessage, "Bookings and income refreshed.");
  } catch (error) {
    showAdminMessage(error.message, true);
  }
});
select("#exportBookings").addEventListener("click", exportCsv);

cancelKeepDepositBtn.addEventListener("click", () => {
  const pending = pendingCancelAction;
  pendingCancelAction = null;
  cancelDialog.close();
  if (pending) cancelBooking(pending.bookingId, pending.button, false);
});

cancelRefundBtn.addEventListener("click", () => {
  const pending = pendingCancelAction;
  pendingCancelAction = null;
  cancelDialog.close();
  if (pending) cancelBooking(pending.bookingId, pending.button, true);
});

cancelDismissBtn.addEventListener("click", () => {
  pendingCancelAction = null;
  cancelDialog.close();
});

clientForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = clientForm.querySelector('button[type="submit"]');
  button.disabled = true;
  showMessage(clientMessage, "Saving client…");
  try {
    const response = await fetch("/api/clients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(new FormData(clientForm))),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Couldn't add that client.");
    clientForm.reset();
    await loadAdminData();
    showMessage(clientMessage, "Client added.");
  } catch (error) {
    showMessage(clientMessage, error.message, true);
  } finally {
    button.disabled = false;
  }
});

packageForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = packageForm.querySelector('button[type="submit"]');
  button.disabled = true;
  showMessage(packageMessage, "Saving package…");
  try {
    const response = await fetch("/api/packages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(new FormData(packageForm))),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Couldn't add that package.");
    packageForm.reset();
    await loadPackages();
    await loadAdminData();
    showMessage(packageMessage, "Service package added.");
  } catch (error) {
    showMessage(packageMessage, error.message, true);
  } finally {
    button.disabled = false;
  }
});

paymentForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = paymentForm.querySelector('button[type="submit"]');
  button.disabled = true;
  showMessage(paymentMessage, "Saving payment…");
  try {
    const response = await fetch("/api/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(new FormData(paymentForm))),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Couldn't record that payment.");
    paymentForm.reset();
    showMessage(paymentMessage, "Payment recorded.");
    await loadAdminData();
  } catch (error) {
    showMessage(paymentMessage, error.message, true);
  } finally {
    button.disabled = false;
  }
});

loadPackages();
