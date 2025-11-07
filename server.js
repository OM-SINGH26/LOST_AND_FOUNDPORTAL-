// --- Imports ---
const express = require('express');
const multer = require('multer');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const axios = require('axios'); // Added to connect external APIs if needed

// --- Server Setup ---
const app = express();
const PORT = process.env.PORT || 3000;

// --- Middleware Configuration ---
// Enable CORS for all origins
app.use(cors());

// Middleware to parse JSON bodies
app.use(express.json());
app.use(express.urlencoded({ extended: true })); // For form submissions

// Serve static files (frontend and uploaded images)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use(express.static(path.join(__dirname, 'public'))); // Serve HTML, CSS, JS

// --- Data Storage and Persistence ---
// In-memory storage for items
let items = [];
const ITEMS_FILE = path.join(__dirname, 'items.json');

// Load items from file if it exists
if (fs.existsSync(ITEMS_FILE)) {
    try {
        items = JSON.parse(fs.readFileSync(ITEMS_FILE, 'utf8'));
        console.log('Items loaded from items.json');
    } catch (error) {
        console.error('Error loading items from file:', error);
    }
}

// Function to save items to file
const saveItems = () => {
    fs.writeFileSync(ITEMS_FILE, JSON.stringify(items, null, 2), 'utf8');
};

// --- File Upload Configuration ---
// Configure multer for handling file uploads
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        const uploadDir = path.join(__dirname, 'uploads');
        if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);
        cb(null, uploadDir);
    },
    filename: function (req, file, cb) {
        cb(null, Date.now() + '-' + file.originalname);
    }
});
const upload = multer({ storage });

// --- API Endpoints ---

// --- CRUD Operations for Items ---

// 1. POST /api/items - Add a new lost or found item
app.post('/api/items', upload.single('image'), (req, res) => {
    const { name, category, description, location, date, time, reporterName, contact, status } = req.body;
    const image = req.file ? `/uploads/${req.file.filename}` : null;

    if (!name || !category || !description || !location || !date || !reporterName || !contact || !status) {
        return res.status(400).json({ message: 'All required fields must be provided.' });
    }

    const newItem = {
        id: items.length > 0 ? Math.max(...items.map(item => item.id)) + 1 : 1,
        name,
        category,
        description,
        location,
        date,
        time: time || null,
        reporterName,
        contact,
        status,
        image: image || 'https://via.placeholder.com/150?text=No+Image',
        timestamp: new Date().toISOString()
    };

    items.push(newItem);
    saveItems();
    res.status(201).json(newItem);
});

// 2. GET /api/items - Retrieve all items with optional filters
app.get('/api/items', (req, res) => {
    const { category, location, status, search } = req.query;

    let filteredItems = items;
    if (category) filteredItems = filteredItems.filter(item => item.category === category);
    if (location) filteredItems = filteredItems.filter(item => item.location === location);
    if (status) filteredItems = filteredItems.filter(item => item.status === status);
    if (search) {
        const searchLower = search.toLowerCase();
        filteredItems = filteredItems.filter(item =>
            item.name.toLowerCase().includes(searchLower) ||
            item.description.toLowerCase().includes(searchLower)
        );
    }

    filteredItems.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    res.status(200).json(filteredItems);
});

// 3. GET /api/items/:id - Get a single item by ID
app.get('/api/items/:id', (req, res) => {
    const id = parseInt(req.params.id);
    const item = items.find(i => i.id === id);
    if (!item) return res.status(404).json({ message: 'Item not found' });
    res.json(item);
});

// 4. PUT /api/items/:id - Update an item
app.put('/api/items/:id', upload.single('image'), (req, res) => {
    const id = parseInt(req.params.id);
    const itemIndex = items.findIndex(i => i.id === id);
    if (itemIndex === -1) return res.status(404).json({ message: 'Item not found' });

    const { name, category, description, location, date, time, reporterName, contact, status } = req.body;
    const image = req.file ? `/uploads/${req.file.filename}` : items[itemIndex].image;

    items[itemIndex] = {
        ...items[itemIndex],
        name: name || items[itemIndex].name,
        category: category || items[itemIndex].category,
        description: description || items[itemIndex].description,
        location: location || items[itemIndex].location,
        date: date || items[itemIndex].date,
        time: time || items[itemIndex].time,
        reporterName: reporterName || items[itemIndex].reporterName,
        contact: contact || items[itemIndex].contact,
        status: status || items[itemIndex].status,
        image,
        timestamp: new Date().toISOString()
    };

    saveItems();
    res.json(items[itemIndex]);
});

// 5. DELETE /api/items/:id - Delete an item
app.delete('/api/items/:id', (req, res) => {
    const id = parseInt(req.params.id);
    const itemIndex = items.findIndex(i => i.id === id);
    if (itemIndex === -1) return res.status(404).json({ message: 'Item not found' });

    // Delete associated image file
    const imagePath = items[itemIndex].image ? path.join(__dirname, items[itemIndex].image) : null;
    if (imagePath && fs.existsSync(imagePath)) fs.unlinkSync(imagePath);

    items.splice(itemIndex, 1);
    saveItems();
    res.json({ message: 'Item deleted successfully' });
});

// --- Additional API Endpoints ---

// 6. External API example (optional)
app.get('/api/external-items', async (req, res) => {
    try {
        const response = await axios.get('https://api.example.com/items'); // Replace with real API
        res.json(response.data);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Error fetching external API' });
    }
});



// --- Frontend Serving ---

// Serve frontend
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'code.html'));
});

// --- Server Initialization ---

// Start server
app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
