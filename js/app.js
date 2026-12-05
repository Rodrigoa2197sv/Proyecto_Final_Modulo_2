const API_URL = 'https://dummyjson.com/products/search';
const LIMIT = 10;
const PLACEHOLDER = './assets/img/placeholder.svg';

const form = document.querySelector('#search-form');
const searchInput = document.querySelector('#search');
const validation = document.querySelector('#validation');
const statusMessage = document.querySelector('#status');
const productGrid = document.querySelector('#products');
const pagination = document.querySelector('#pagination');
const previousButton = document.querySelector('#previous');
const nextButton = document.querySelector('#next');
const pageNumber = document.querySelector('#page-number');
const dollarFormat = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

let activeTerm = '';
let currentPage = 1;
let totalPages = 0;
let loading = false;

async function fetchProducts(term, skip) {
    const params = new URLSearchParams({ q: term, limit: LIMIT, skip });
    const response = await fetch(`${API_URL}?${params}`);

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
            image: Array.isArray(images) ? images[0] || PLACEHOLDER : PLACEHOLDER,
        })),
    };
}

function createText(tag, className, text) {
    const element = document.createElement(tag);
    element.className = className;
    element.textContent = text;
    return element;
}

function createCard(product) {
    const card = document.createElement('article');
    card.className = 'product-card';

    const image = document.createElement('img');
    image.className = 'product-image';
    image.alt = `Imagen de ${product.title}`;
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

function updatePagination() {
    pagination.hidden = totalPages === 0;
    previousButton.disabled = loading || currentPage <= 1;
    nextButton.disabled = loading || currentPage >= totalPages;
    pageNumber.textContent = totalPages ? `Página ${currentPage} de ${totalPages}` : '';
}

function renderPage(term, page, { products, total }) {
    currentPage = page;
    totalPages = Math.ceil(total / LIMIT);
    const cards = document.createDocumentFragment();
    products.forEach((product) => cards.append(createCard(product)));
    productGrid.replaceChildren(cards);

    statusMessage.textContent = total === 0
        ? `No se encontraron productos para «${term}» (0 resultados).`
        : `${total} ${total === 1 ? 'resultado' : 'resultados'} para «${term}».`;
}

async function loadPage(term, page) {
    loading = true;
    statusMessage.textContent = 'Buscando productos…';
    updatePagination();

    try {
        const result = await fetchProducts(term, (page - 1) * LIMIT);
        renderPage(term, page, result);
    } catch {
        statusMessage.textContent = 'No se pudo conectar con DummyJSON. Intenta de nuevo.';
    } finally {
        loading = false;
        updatePagination();
    }
}

function searchProducts(term) {
    if (loading) {
        return;
    }

    activeTerm = term;
    currentPage = 1;
    totalPages = 0;
    productGrid.replaceChildren();
    loadPage(term, 1);
}

function changePage(page) {
    if (!loading && page >= 1 && page <= totalPages) {
        loadPage(activeTerm, page);
    }
}

form.addEventListener('submit', (event) => {
    event.preventDefault();
    const search = searchInput.value;
    const term = search.trim().toLowerCase();
    validation.textContent = '';

    if (!term) {
        validation.textContent = 'Escribe un término para buscar productos.';
        searchInput.focus();
        return;
    }

    searchProducts(term);
});

previousButton.addEventListener('click', () => changePage(currentPage - 1));
nextButton.addEventListener('click', () => changePage(currentPage + 1));
