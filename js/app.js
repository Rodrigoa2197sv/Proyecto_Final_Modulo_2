const API_URL = 'https://dummyjson.com/products/search';
const LIMIT = 10;
const PLACEHOLDER = './assets/img/placeholder.svg';
const terms = [];
const cache = [];

const form = document.querySelector('#search-form');
const searchInput = document.querySelector('#search');
const validation = document.querySelector('#validation');
const statusMessage = document.querySelector('#status');
const historySection = document.querySelector('#history');
const recentTerms = document.querySelector('#recent-terms');
const productGrid = document.querySelector('#products');
const pagination = document.querySelector('#pagination');
const previousButton = document.querySelector('#previous');
const nextButton = document.querySelector('#next');
const pageNumber = document.querySelector('#page-number');
const dollarFormat = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

let activeTerm = '';
let currentPage = 1;
let totalPages = 0;
let pendingRequest = null;

function getProductImage(images) {
    const firstImage = Array.isArray(images) ? images[0] : '';
    if (typeof firstImage !== 'string' || !firstImage) {
        return PLACEHOLDER;
    }

    try {
        const url = new URL(firstImage);
        return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : PLACEHOLDER;
    } catch {
        return PLACEHOLDER;
    }
}

async function fetchProducts(term, skip, signal) {
    const params = new URLSearchParams({ q: term, limit: LIMIT, skip });
    const response = await fetch(`${API_URL}?${params}`, { signal });

    if (!response.ok) {
        throw new Error(`DummyJSON respondió con HTTP ${response.status}`);
    }

    const { products, total } = await response.json();
    return {
        total,
        products: products.map(({ id, title, category, price, stock, images }) => ({
            id,
            title,
            category,
            price,
            stock,
            image: getProductImage(images),
        })),
    };
}

function createText(tag, className, text) {
    const element = document.createElement(tag);
    element.className = className;
    element.textContent = text;
    return element;
}

function renderHistory() {
    const items = document.createDocumentFragment();

    terms.forEach((term) => {
        const item = document.createElement('li');
        const button = createText('button', 'term-button', term);
        button.type = 'button';
        button.addEventListener('click', () => {
            searchInput.value = term;
            searchProducts(term);
        });
        item.append(button);
        items.append(item);
    });

    recentTerms.replaceChildren(items);
    historySection.hidden = terms.length === 0;
}

function rememberTerm(term) {
    if (terms.includes(term)) {
        return;
    }

    terms.unshift(term);
    if (terms.length > 5) {
        const oldestTerm = terms.pop();
        const index = cache.findIndex((entry) => entry.term === oldestTerm);
        if (index !== -1) {
            cache.splice(index, 1);
        }
    }
    renderHistory();
}

function createCard(product) {
    const card = document.createElement('article');
    card.className = 'product-card';

    const image = document.createElement('img');
    image.className = 'product-image';
    image.alt = `Imagen de ${product.title}`;
    if (product.image !== PLACEHOLDER) {
        image.addEventListener('error', () => {
            image.src = PLACEHOLDER;
        }, { once: true });
    }
    image.src = product.image;

    card.append(
        createText('p', 'product-id', `ID: ${product.id}`),
        image,
        createText('h2', 'product-title', product.title),
        createText('p', 'product-price', dollarFormat.format(product.price)),
        createText('p', 'product-detail', `Categoría: ${product.category}`),
        createText('p', 'product-detail', `Stock: ${product.stock} ${product.stock === 1 ? 'unidad' : 'unidades'}`),
    );
    return card;
}

function updateControls() {
    const loading = pendingRequest !== null;
    productGrid.setAttribute('aria-busy', String(loading));
    pagination.hidden = totalPages === 0;
    previousButton.disabled = loading || currentPage <= 1;
    nextButton.disabled = loading || currentPage >= totalPages;
    pageNumber.textContent = totalPages ? `Página ${currentPage} de ${totalPages}` : '';
}

function showStatus(message, state = '') {
    statusMessage.textContent = message;
    statusMessage.dataset.state = state;
}

function renderPage(term, page, { products, total }) {
    currentPage = page;
    totalPages = Math.ceil(total / LIMIT);
    const cards = document.createDocumentFragment();
    products.forEach((product) => cards.append(createCard(product)));
    productGrid.replaceChildren(cards);

    showStatus(total === 0
        ? `No se encontraron productos para «${term}» (0 resultados).`
        : `${total} ${total === 1 ? 'resultado' : 'resultados'} para «${term}».`);
}

async function loadPage(term, page) {
    const skip = (page - 1) * LIMIT;
    if (pendingRequest?.term === term && pendingRequest.skip === skip) {
        return;
    }
    pendingRequest?.controller.abort();

    const entry = cache.find((item) => item.term === term);
    const savedPage = entry?.results.find((item) => item.skip === skip);

    if (savedPage) {
        pendingRequest = null;
        renderPage(term, page, { products: savedPage.products, total: entry.total });
        updateControls();
        return;
    }

    const request = { term, skip, controller: new AbortController() };
    pendingRequest = request;
    showStatus('Buscando productos…');
    updateControls();

    try {
        const result = await fetchProducts(term, skip, request.controller.signal);
        if (pendingRequest !== request) {
            return;
        }

        if (entry) {
            entry.total = result.total;
            entry.results.push({ skip, products: result.products });
        } else {
            cache.push({ term, total: result.total, results: [{ skip, products: result.products }] });
        }
        renderPage(term, page, result);
    } catch {
        if (pendingRequest === request) {
            showStatus('No se pudo conectar con DummyJSON. Intenta de nuevo.', 'error');
        }
    } finally {
        if (pendingRequest === request) {
            pendingRequest = null;
            updateControls();
        }
    }
}

function clearValidation() {
    validation.textContent = '';
    searchInput.removeAttribute('aria-invalid');
}

function searchProducts(term) {
    clearValidation();
    rememberTerm(term);
    activeTerm = term;
    currentPage = 1;
    totalPages = 0;
    productGrid.replaceChildren();
    loadPage(term, 1);
}

function changePage(page) {
    if (!pendingRequest && page >= 1 && page <= totalPages) {
        loadPage(activeTerm, page);
    }
}

form.addEventListener('submit', (event) => {
    event.preventDefault();
    const search = searchInput.value;
    const term = search.trim().toLowerCase();
    if (!term) {
        validation.textContent = 'Escribe un término para buscar productos.';
        searchInput.setAttribute('aria-invalid', 'true');
        searchInput.focus();
        return;
    }

    searchProducts(term);
});

searchInput.addEventListener('input', clearValidation);
previousButton.addEventListener('click', () => changePage(currentPage - 1));
nextButton.addEventListener('click', () => changePage(currentPage + 1));
