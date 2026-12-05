const API_URL = 'https://dummyjson.com/products/search';
const LIMIT = 10;
const PLACEHOLDER = './assets/img/placeholder.svg';

const form = document.querySelector('#search-form');
const searchInput = document.querySelector('#search');
const validation = document.querySelector('#validation');
const statusMessage = document.querySelector('#status');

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

async function searchProducts(term) {
    statusMessage.textContent = 'Buscando productos…';

    try {
        const { total } = await fetchProducts(term, 0);
        statusMessage.textContent = total === 0
            ? 'No se encontraron productos.'
            : `${total} ${total === 1 ? 'resultado' : 'resultados'} para «${term}».`;
    } catch {
        statusMessage.textContent = 'No se pudo conectar con DummyJSON. Intenta de nuevo.';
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
