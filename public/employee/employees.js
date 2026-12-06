
"use strict";

document.addEventListener("DOMContentLoaded", () => {
  const $ = (id) => document.getElementById(id);

  const formPanel = $("employeeFormPanel");
  const form = $("employeeForm");
  const table = $("employeesTable");

  let employees = [];
  let saving = false;

  async function api(url, options = {}) {
    const response = await fetch(url, {
      credentials: "same-origin",
      ...options
    });

    const data = await response.json().catch(() => ({}));

    if (response.status === 401) {
      window.location.href = "/admin/login.html";
      throw new Error("Please log in again.");
    }

    if (!response.ok || data.success === false) {
      throw new Error(data.message || "Request failed.");
    }

    return data;
  }

  function showMessage(id, message, isError = false) {
    const el = $(id);
    el.textContent = message;
    el.style.color = isError ? "#b42318" : "#176b45";
  }

  function openForm(employee = null) {
    form.reset();
    $("employeeId").value = employee ? employee.employee_id : "";
    $("formTitle").textContent = employee ? "Edit Employee" : "Add New Employee";
    $("saveEmployeeBtn").textContent = employee ? "Update Employee" : "Save Employee";
    $("cancelEditBtn").hidden = !employee;
    $("status").value = employee ? employee.employee_status : "Active";

    if (employee) {
      $("firstName").value = employee.first_name || "";
      $("middleName").value = employee.middle_name || "";
      $("lastName").value = employee.last_name || "";
      $("mobile").value = employee.mobile || "";
      $("department").value = employee.department || "Front Office";
      $("designation").value = employee.designation || "";
      $("joiningDate").value = String(employee.joining_date || "").slice(0, 10);
      $("monthlySalary").value = employee.monthly_salary ?? "";
    } else {
      $("designation").value = "Reception";
    }

    showMessage("formMessage", "");
    formPanel.hidden = false;
    formPanel.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function closeForm() {
    form.reset();
    $("employeeId").value = "";
    formPanel.hidden = true;
    showMessage("formMessage", "");
  }

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  function photoUrl(employee) {
    if (!employee.photo_filename) return "";
    return "/api/admin/employee-photos/" +
      encodeURIComponent(employee.photo_filename);
  }

  function renderEmployees() {
    const query = $("employeeSearch").value.trim().toLowerCase();
    const status = $("statusFilter").value;

    const filtered = employees.filter((employee) => {
      const searchable = [
        employee.employee_code,
        employee.first_name,
        employee.middle_name,
        employee.last_name,
        employee.mobile,
        employee.department,
        employee.designation
      ].join(" ").toLowerCase();

      return searchable.includes(query) &&
        (status === "all" || employee.employee_status === status);
    });

    if (!filtered.length) {
      table.innerHTML = `
        <tr><td colspan="10">No employees found.</td></tr>
      `;
      return;
    }

    table.innerHTML = filtered.map((employee) => {
      const fullName = [
        employee.first_name,
        employee.middle_name,
        employee.last_name
      ].filter(Boolean).join(" ");

      const photo = photoUrl(employee);
      const photoHTML = photo
        ? `<img class="employee-photo" src="${escapeHTML(photo)}" alt="Employee photo">`
        : `<span class="employee-photo" style="display:inline-grid;place-items:center">👤</span>`;

      const statusClass = employee.employee_status === "Active"
        ? "status-active"
        : "status-inactive";

      return `
        <tr>
          <td>${escapeHTML(employee.employee_code)}</td>
          <td>${photoHTML}</td>
          <td>${escapeHTML(fullName)}</td>
          <td>${escapeHTML(employee.mobile)}</td>
          <td>${escapeHTML(employee.department)}</td>
          <td>${escapeHTML(employee.designation)}</td>
          <td>${escapeHTML(employee.joining_date)}</td>
          <td>₹${Number(employee.monthly_salary).toLocaleString("en-IN")}</td>
          <td>
            <span class="status-pill ${statusClass}">
              ${escapeHTML(employee.employee_status)}
            </span>
          </td>
          <td>
            <button class="action-btn" type="button"
              data-action="edit" data-id="${employee.employee_id}">
              Edit
            </button>
            <button class="action-btn delete" type="button"
              data-action="remove" data-id="${employee.employee_id}">
              Remove
            </button>
          </td>
        </tr>
      `;
    }).join("");
  }

  async function loadEmployees() {
    table.innerHTML = `<tr><td colspan="10">Loading employees...</td></tr>`;
    showMessage("listMessage", "");

    try {
      const data = await api("/api/admin/employees");
      employees = data.employees || [];

      $("employeeCount").textContent = data.counts?.total ?? employees.length;
      $("activeCount").textContent = data.counts?.active ?? 0;
      $("inactiveCount").textContent = data.counts?.inactive ?? 0;

      renderEmployees();
    } catch (error) {
      table.innerHTML = `<tr><td colspan="10">Unable to load employees.</td></tr>`;
      showMessage("listMessage", error.message, true);
    }
  }

  $("addEmployeeBtn").addEventListener("click", () => openForm());
  $("closeFormBtn").addEventListener("click", closeForm);
  $("cancelEditBtn").addEventListener("click", closeForm);
  $("refreshEmployees").addEventListener("click", loadEmployees);
  $("employeeSearch").addEventListener("input", renderEmployees);
  $("statusFilter").addEventListener("change", renderEmployees);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (saving) return;

    const id = $("employeeId").value;
    const photo = $("photo").files[0];

    if (photo && photo.size > 5 * 1024 * 1024) {
      showMessage("formMessage", "Photo must be 5 MB or smaller.", true);
      return;
    }

    const body = new FormData();
    body.append("firstName", $("firstName").value.trim());
    body.append("middleName", $("middleName").value.trim());
    body.append("lastName", $("lastName").value.trim());
    body.append("mobile", $("mobile").value.trim());
    body.append("department", $("department").value);
    body.append("designation", $("designation").value.trim());
    body.append("joiningDate", $("joiningDate").value);
    body.append("monthlySalary", $("monthlySalary").value);
    body.append("status", $("status").value);

    if (photo) body.append("photo", photo);

    saving = true;
    $("saveEmployeeBtn").disabled = true;
    showMessage("formMessage", id ? "Updating employee..." : "Saving employee...");

    try {
      const url = id
        ? `/api/admin/employees/${encodeURIComponent(id)}`
        : "/api/admin/employees";

      const data = await api(url, {
        method: id ? "PATCH" : "POST",
        body
      });

      closeForm();
      await loadEmployees();
      showMessage("listMessage", data.message || "Employee saved successfully.");
    } catch (error) {
      showMessage("formMessage", error.message, true);
    } finally {
      saving = false;
      $("saveEmployeeBtn").disabled = false;
    }
  });

  table.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;

    const id = Number(button.dataset.id);
    const employee = employees.find((item) => Number(item.employee_id) === id);

    if (!employee) return;

    if (button.dataset.action === "edit") {
      openForm(employee);
      return;
    }

    if (button.dataset.action === "remove") {
      const name = [
        employee.first_name,
        employee.middle_name,
        employee.last_name
      ].filter(Boolean).join(" ");

      if (!window.confirm(
        `Remove ${name} from the active employee list?\n\nThe employee record will be archived, not permanently deleted.`
      )) return;

      button.disabled = true;

      try {
        const data = await api(`/api/admin/employees/${id}`, {
          method: "DELETE"
        });

        await loadEmployees();
        showMessage("listMessage", data.message || "Employee removed.");
      } catch (error) {
        showMessage("listMessage", error.message, true);
        button.disabled = false;
      }
    }
  });

  $("logoutBtn").addEventListener("click", async () => {
    if (!window.confirm("Are you sure you want to logout?")) return;

    try {
      await api("/api/admin/logout", { method: "POST" });
      window.location.href = "/admin/login.html";
    } catch (error) {
      showMessage("listMessage", error.message, true);
    }
  });

  loadEmployees();
});
