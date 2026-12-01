/* =========================================
   CONFIGURAÇÃO SUPABASE
========================================= */

const SUPABASE_URL = "SUA_SUPABASE_URL";
const SUPABASE_ANON_KEY = "SUA_SUPABASE_ANON_KEY";

const db = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);


/* =========================================
   ELEMENTOS
========================================= */

const loginScreen = document.getElementById("loginScreen");
const app = document.getElementById("app");

const loginForm = document.getElementById("loginForm");
const signupButton = document.getElementById("signupButton");
const logoutButton = document.getElementById("logoutButton");

const loginMessage = document.getElementById("loginMessage");

const transactionForm = document.getElementById("transactionForm");
const formContainer = document.getElementById("transactionFormContainer");

const transactionsList = document.getElementById("transactionsList");

const totalBalance = document.getElementById("totalBalance");
const totalIncome = document.getElementById("totalIncome");
const totalExpense = document.getElementById("totalExpense");

const searchInput = document.getElementById("searchInput");

let currentUser = null;
let transactions = [];
let currentFilter = "all";


/* =========================================
   UTILITÁRIOS
========================================= */

function formatCurrency(value) {
    return Number(value).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}

function formatDate(date) {
    const [year, month, day] = date.split("-");

    return `${day}/${month}/${year}`;
}

function localDate() {
    const now = new Date();

    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function showMessage(message, isError = false) {
    const element = document.getElementById("tableMessage");

    element.textContent = message;
    element.style.color = isError ? "#e65365" : "#16a879";
}

function setLoginMessage(message, isError = true) {
    loginMessage.textContent = message;
    loginMessage.style.color = isError ? "#e65365" : "#16a879";
}

function showApp() {
    loginScreen.classList.add("hidden");
    app.classList.remove("hidden");

    document.getElementById("userEmail").textContent =
        currentUser.email || "";

    document.getElementById("currentDate").textContent =
        new Date().toLocaleDateString("pt-BR", {
            day: "2-digit",
            month: "long",
            year: "numeric"
        });

    loadTransactions();
}

function showLogin() {
    app.classList.add("hidden");
    loginScreen.classList.remove("hidden");

    transactions = [];
}


/* =========================================
   AUTENTICAÇÃO
========================================= */

// Verificar sessão existente

async function checkSession() {
    const { data, error } = await db.auth.getSession();

    if (error) {
        setLoginMessage(error.message);
        return;
    }

    if (data.session) {
        currentUser = data.session.user;
        showApp();
    } else {
        showLogin();
    }
}


// Login

loginForm.addEventListener("submit", async (event) => {

    event.preventDefault();

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    const button = document.getElementById("loginButton");

    button.disabled = true;
    button.textContent = "Entrando...";

    setLoginMessage("");

    const { data, error } = await db.auth.signInWithPassword({
        email,
        password
    });

    button.disabled = false;
    button.textContent = "Entrar na plataforma";

    if (error) {
        setLoginMessage(error.message);
        return;
    }

    currentUser = data.user;
    showApp();

});


// Cadastro

signupButton.addEventListener("click", async () => {

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    if (!email || password.length < 6) {
        setLoginMessage("Informe um e-mail e uma senha com pelo menos 6 caracteres.");
        return;
    }

    signupButton.disabled = true;
    signupButton.textContent = "Criando conta...";

    const { data, error } = await db.auth.signUp({
        email,
        password
    });

    signupButton.disabled = false;
    signupButton.textContent = "Criar uma conta";

    if (error) {
        setLoginMessage(error.message);
        return;
    }

    if (data.session) {
        currentUser = data.user;
        showApp();
    } else {
        setLoginMessage(
            "Cadastro realizado! Verifique seu e-mail para confirmar a conta.",
            false
        );
    }

});


// Logout

logoutButton.addEventListener("click", async () => {

    logoutButton.disabled = true;

    const { error } = await db.auth.signOut();

    logoutButton.disabled = false;

    if (error) {
        alert("Não foi possível sair: " + error.message);
        return;
    }

    currentUser = null;
    showLogin();

});


// Monitorar alterações de sessão

db.auth.onAuthStateChange((event, session) => {

    if (event === "SIGNED_OUT") {
        currentUser = null;
        showLogin();
    }

    if (event === "SIGNED_IN" && session) {
        currentUser = session.user;
    }

});


/* =========================================
   CARREGAR MOVIMENTAÇÕES
========================================= */

async function loadTransactions() {

    if (!currentUser) return;

    transactionsList.innerHTML = `
        <tr>
            <td colspan="6" class="empty-state">
                Carregando...
            </td>
        </tr>
    `;

    const { data, error } = await db
        .from("transactions")
        .select("*")
        .eq("user_id", currentUser.id)
        .order("transaction_date", { ascending: false })
        .order("id", { ascending: false });

    if (error) {
        transactionsList.innerHTML = `
            <tr>
                <td colspan="6" class="empty-state">
                    Erro ao carregar movimentações.
                </td>
            </tr>
        `;

        showMessage(error.message, true);
        return;
    }

    transactions = data || [];

    updateDashboard();
    renderTransactions();

}


/* =========================================
   ATUALIZAR DASHBOARD
========================================= */

function updateDashboard() {

    const income = transactions
        .filter(item => item.type === "income")
        .reduce((total, item) => total + Number(item.amount), 0);

    const expense = transactions
        .filter(item => item.type === "expense")
        .reduce((total, item) => total + Number(item.amount), 0);

    const balance = income - expense;

    totalIncome.textContent = formatCurrency(income);
    totalExpense.textContent = formatCurrency(expense);
    totalBalance.textContent = formatCurrency(balance);

    totalBalance.style.color = balance < 0 ? "#e65365" : "#635bdb";

}


/* =========================================
   RENDERIZAR TABELA
========================================= */

function renderTransactions() {

    let filtered = [...transactions];

    // Filtrar por tipo

    if (currentFilter !== "all") {
        filtered = filtered.filter(item =>
            item.type === currentFilter
        );
    }

    // Pesquisar

    const search = searchInput.value.toLowerCase().trim();

    if (search) {
        filtered = filtered.filter(item =>
            item.description.toLowerCase().includes(search) ||
            item.category.toLowerCase().includes(search)
        );
    }

    if (filtered.length === 0) {

        transactionsList.innerHTML = `
            <tr>
                <td colspan="6" class="empty-state">
                    Nenhuma movimentação encontrada.
                </td>
            </tr>
        `;

        return;
    }

    transactionsList.innerHTML = filtered.map(item => {

        const isIncome = item.type === "income";

        return `
            <tr>

                <td>${escapeHTML(item.description)}</td>

                <td>${escapeHTML(item.category)}</td>

                <td>${formatDate(item.transaction_date)}</td>

                <td>
                    <span class="type-badge ${isIncome ? "type-income" : "type-expense"}">
                        ${isIncome ? "Receita" : "Despesa"}
                    </span>
                </td>

                <td class="${isIncome ? "income-value" : "expense-value"}">
                    ${isIncome ? "+" : "-"} ${formatCurrency(item.amount)}
                </td>

                <td>
                    <div class="action-buttons">

                        <button
                            type="button"
                            data-action="edit"
                            data-id="${item.id}"
                        >
                            Editar
                        </button>

                        <button
                            type="button"
                            class="delete-button"
                            data-action="delete"
                            data-id="${item.id}"
                        >
                            Excluir
                        </button>

                    </div>
                </td>

            </tr>
        `;

    }).join("");

}


// Escapar conteúdo dinâmico para evitar injeção de HTML

function escapeHTML(value) {

    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);

}


/* =========================================
   ABRIR FORMULÁRIO
========================================= */

document.getElementById("newTransactionButton")
    .addEventListener("click", () => {

        transactionForm.reset();

        document.getElementById("transactionId").value = "";
        document.getElementById("transactionDate").value = localDate();

        document.getElementById("formTitle").textContent =
            "Nova movimentação";

        document.getElementById("saveButton").textContent =
            "Salvar movimentação";

        formContainer.classList.remove("hidden");

        document.getElementById("description").focus();

    });


function closeForm() {

    formContainer.classList.add("hidden");
    transactionForm.reset();

    document.getElementById("transactionId").value = "";

}


document.getElementById("closeFormButton")
    .addEventListener("click", closeForm);

document.getElementById("cancelButton")
    .addEventListener("click", closeForm);


/* =========================================
   CADASTRAR E EDITAR
========================================= */

transactionForm.addEventListener("submit", async (event) => {

    event.preventDefault();

    if (!currentUser) return;

    const id = document.getElementById("transactionId").value;

    const description = document.getElementById("description").value.trim();

    const amount = Number(document.getElementById("amount").value);

    const type = document.getElementById("type").value;

    const category = document.getElementById("category").value;

    const transactionDate = document.getElementById("transactionDate").value;

    if (!description || !Number.isFinite(amount) || amount <= 0 || !transactionDate) {
        alert("Preencha todos os campos corretamente.");
        return;
    }

    const button = document.getElementById("saveButton");

    button.disabled = true;
    button.textContent = "Salvando...";

    const transactionData = {
        description,
        amount,
        type,
        category,
        transaction_date: transactionDate,
        user_id: currentUser.id
    };

    let result;

    if (id) {

        // UPDATE

        result = await db
            .from("transactions")
            .update(transactionData)
            .eq("id", id)
            .eq("user_id", currentUser.id)
            .select();

    } else {

        // CREATE

        result = await db
            .from("transactions")
            .insert([transactionData])
            .select();

    }

    button.disabled = false;
    button.textContent = id
        ? "Salvar alterações"
        : "Salvar movimentação";

    if (result.error) {
        alert("Erro ao salvar: " + result.error.message);
        return;
    }

    if (!result.data || result.data.length === 0) {
        alert("Não foi possível salvar a movimentação.");
        return;
    }

    closeForm();

    await loadTransactions();

    showMessage(
        id
            ? "Movimentação atualizada com sucesso!"
            : "Movimentação cadastrada com sucesso!"
    );

});


/* =========================================
   EDITAR E EXCLUIR
========================================= */

transactionsList.addEventListener("click", async (event) => {

    const button = event.target.closest("button[data-action]");

    if (!button) return;

    const id = button.dataset.id;

    const action = button.dataset.action;

    const item = transactions.find(
        transaction => String(transaction.id) === id
    );

    if (!item) return;


    // EDITAR

    if (action === "edit") {

        document.getElementById("transactionId").value = item.id;

        document.getElementById("description").value =
            item.description;

        document.getElementById("amount").value =
            item.amount;

        document.getElementById("type").value =
            item.type;

        document.getElementById("category").value =
            item.category;

        document.getElementById("transactionDate").value =
            item.transaction_date;

        document.getElementById("formTitle").textContent =
            "Editar movimentação";

        document.getElementById("saveButton").textContent =
            "Salvar alterações";

        formContainer.classList.remove("hidden");

        formContainer.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });

    }


    // EXCLUIR

    if (action === "delete") {

        const confirmed = confirm(
            `Deseja realmente excluir "${item.description}"?`
        );

        if (!confirmed) return;

        button.disabled = true;

        const { error } = await db
            .from("transactions")
            .delete()
            .eq("id", id)
            .eq("user_id", currentUser.id);

        if (error) {

            button.disabled = false;

            alert("Erro ao excluir: " + error.message);

            return;
        }

        await loadTransactions();

        showMessage("Movimentação excluída com sucesso!");

    }

});


/* =========================================
   FILTROS
========================================= */

document.querySelectorAll(".filter-button").forEach(button => {

    button.addEventListener("click", () => {

        document.querySelectorAll(".filter-button")
            .forEach(item => item.classList.remove("active"));

        button.classList.add("active");

        currentFilter = button.dataset.filter;

        renderTransactions();

    });

});


/* =========================================
   PESQUISA
========================================= */

searchInput.addEventListener("input", renderTransactions);


/* =========================================
   INICIALIZAÇÃO
========================================= */

document.getElementById("transactionDate").value = localDate();

checkSession();
