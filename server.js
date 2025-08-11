const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Database setup
const db = new sqlite3.Database('./db/billing.db', (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
  } else {
    console.log('Connected to the billing database.');
    initializeDatabase();
    updateExistingProducts(); // Update existing products with default values
  }
});

// Initialize database tables
function initializeDatabase() {
  db.serialize(() => {
    // Create users table
    db.run(`CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      role TEXT DEFAULT 'user',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Create admin table
    db.run(`CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Insert default admin if not exists
    db.run(`INSERT OR IGNORE INTO admins (email, name) VALUES 
      ('admin@billing.com', 'Administrator'),
      ('manager@billing.com', 'Manager')`);

    // Create categories table
    db.run(`CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Insert default categories if not exists
    db.run(`INSERT OR IGNORE INTO categories (name) VALUES 
      ('Appetizers'),
      ('Main Course'),
      ('Desserts'),
      ('Beverages'),
      ('Snacks')`);

    // Create products table with extended fields
    db.run(`CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT DEFAULT 'Appetizers',
      branch TEXT DEFAULT 'Main Branch',
      shortcut TEXT DEFAULT '',
      price REAL NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Add new columns to existing products table if they don't exist
    db.run(`ALTER TABLE products ADD COLUMN category TEXT DEFAULT 'Appetizers'`, (err) => {
      if (err && !err.message.includes('duplicate column name')) {
        console.error('Error adding category column:', err);
      }
    });
    
    db.run(`ALTER TABLE products ADD COLUMN branch TEXT DEFAULT 'Main Branch'`, (err) => {
      if (err && !err.message.includes('duplicate column name')) {
        console.error('Error adding branch column:', err);
      }
    });
    
    db.run(`ALTER TABLE products ADD COLUMN shortcut TEXT DEFAULT ''`, (err) => {
      if (err && !err.message.includes('duplicate column name')) {
        console.error('Error adding shortcut column:', err);
      }
    });

    // Create bills table
    db.run(`CREATE TABLE IF NOT EXISTS bills (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      total_amount REAL NOT NULL,
      status TEXT DEFAULT 'pending',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users (id)
    )`);

    // Create bill_items table
    db.run(`CREATE TABLE IF NOT EXISTS bill_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      bill_id INTEGER,
      product_id INTEGER,
      quantity INTEGER NOT NULL,
      unit_price REAL NOT NULL,
      subtotal REAL NOT NULL,
      FOREIGN KEY (bill_id) REFERENCES bills (id),
      FOREIGN KEY (product_id) REFERENCES products (id)
    )`);

    // Create payments table
    db.run(`CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      bill_id INTEGER,
      amount REAL NOT NULL,
      payment_date DATETIME DEFAULT CURRENT_TIMESTAMP,
      payment_method TEXT,
      FOREIGN KEY (bill_id) REFERENCES bills (id)
    )`);

    console.log('Database tables initialized successfully');
  });
}

// Update existing products with default values if they don't have category, branch, or shortcut
function updateExistingProducts() {
  // Wait a moment for ALTER TABLE commands to complete
  setTimeout(() => {
    db.run(`UPDATE products SET 
      category = CASE WHEN category IS NULL OR category = '' THEN 'Appetizers' ELSE category END,
      branch = CASE WHEN branch IS NULL OR branch = '' THEN 'Main Branch' ELSE branch END,
      shortcut = CASE WHEN shortcut IS NULL OR shortcut = '' THEN UPPER(SUBSTR(name, 1, 3)) ELSE shortcut END
      WHERE category IS NULL OR category = '' OR branch IS NULL OR branch = '' OR shortcut IS NULL OR shortcut = ''`,
      function(err) {
        if (err) {
          console.error('Error updating existing products:', err);
        } else {
          console.log(`Updated ${this.changes} existing products with default values`);
        }
      }
    );
  }, 500); // Wait 500ms for schema changes to complete
}

// Routes
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

app.get('/user', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'user.html'));
});

// API Routes for Billing System
app.get('/api/users', (req, res) => {
  db.all('SELECT * FROM users', [], (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json(rows);
  });
});

// Admin authentication endpoints
app.post('/api/admin/login', (req, res) => {
  const { email } = req.body;
  
  if (!email) {
    res.status(400).json({ error: 'Email is required' });
    return;
  }

  db.get('SELECT * FROM admins WHERE email = ?', [email], (err, admin) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    
    if (!admin) {
      res.status(401).json({ error: 'Unauthorized: Email not found in admin database' });
      return;
    }
    
    res.json({ 
      success: true, 
      message: 'Login successful',
      admin: {
        id: admin.id,
        email: admin.email,
        name: admin.name
      }
    });
  });
});

app.get('/api/admins', (req, res) => {
  db.all('SELECT id, email, name, created_at FROM admins', [], (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json(rows);
  });
});

app.get('/api/bills', (req, res) => {
  db.all('SELECT * FROM bills', [], (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json(rows);
  });
});

app.post('/api/bills', (req, res) => {
  const { user_id, total_amount } = req.body;
  db.run(
    'INSERT INTO bills (user_id, total_amount) VALUES (?, ?)',
    [user_id, total_amount],
    function(err) {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      res.json({ id: this.lastID });
    }
  );
});

// Update bill status
app.put('/api/bills/:id/status', (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  
  if (!status || !['pending', 'paid', 'cancelled'].includes(status)) {
    res.status(400).json({ error: 'Valid status is required (pending, paid, cancelled)' });
    return;
  }

  db.run(
    'UPDATE bills SET status = ? WHERE id = ?',
    [status, id],
    function(err) {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      
      if (this.changes === 0) {
        res.status(404).json({ error: 'Bill not found' });
        return;
      }
      
      res.json({ 
        message: 'Bill status updated successfully',
        billId: id,
        status: status
      });
    }
  );
});

// New route: POST /bill - Create bill with items
app.post('/bill', (req, res) => {
  const { items, user_id = 1, subtotal, tax } = req.body; // Include subtotal and tax from frontend
  
  if (!items || !Array.isArray(items) || items.length === 0) {
    res.status(400).json({ error: 'Items array is required and must not be empty' });
    return;
  }

  // Validate items structure
  for (let item of items) {
    if (!item.productId || !item.quantity || item.quantity <= 0) {
      res.status(400).json({ error: 'Each item must have productId and quantity > 0' });
      return;
    }
  }

  // Start transaction
  db.serialize(() => {
    db.run('BEGIN TRANSACTION');

    // Calculate total amount and validate products exist
    let calculatedSubtotal = 0;
    let productPrices = {};

    // First, get all product prices
    const productIds = items.map(item => item.productId);
    const placeholders = productIds.map(() => '?').join(',');
    
    db.all(`SELECT id, price FROM products WHERE id IN (${placeholders})`, productIds, (err, products) => {
      if (err) {
        db.run('ROLLBACK');
        res.status(500).json({ error: err.message });
        return;
      }

      // Create price lookup
      products.forEach(product => {
        productPrices[product.id] = product.price;
      });

      // Validate all products exist and calculate subtotal
      for (let item of items) {
        if (!productPrices[item.productId]) {
          db.run('ROLLBACK');
          res.status(400).json({ error: `Product with ID ${item.productId} not found` });
          return;
        }
        calculatedSubtotal += productPrices[item.productId] * item.quantity;
      }

      // Use frontend calculated values if provided, otherwise calculate server-side
      const finalSubtotal = subtotal !== undefined ? subtotal : calculatedSubtotal;
      const finalTax = tax !== undefined ? tax : (finalSubtotal * 0.05);
      const totalAmount = finalSubtotal + finalTax;

      // Create bill
      db.run(
        'INSERT INTO bills (user_id, total_amount) VALUES (?, ?)',
        [user_id, totalAmount],
        function(err) {
          if (err) {
            db.run('ROLLBACK');
            res.status(500).json({ error: err.message });
            return;
          }

          const billId = this.lastID;
          let itemsInserted = 0;
          let totalItems = items.length;

          // Insert bill items
          items.forEach(item => {
            const unitPrice = productPrices[item.productId];
            const subtotal = unitPrice * item.quantity;

            db.run(
              'INSERT INTO bill_items (bill_id, product_id, quantity, unit_price, subtotal) VALUES (?, ?, ?, ?, ?)',
              [billId, item.productId, item.quantity, unitPrice, subtotal],
              function(err) {
                if (err) {
                  db.run('ROLLBACK');
                  res.status(500).json({ error: err.message });
                  return;
                }

                itemsInserted++;
                if (itemsInserted === totalItems) {
                  // All items inserted successfully
                  db.run('COMMIT');
                  res.json({ 
                    billId: billId,
                    subtotal: finalSubtotal,
                    tax: finalTax,
                    totalAmount: totalAmount,
                    message: 'Bill created successfully with items'
                  });
                }
              }
            );
          });
        }
      );
    });
  });
});

// New route: GET /bills - Get all bills with items
app.get('/bills', (req, res) => {
  db.all(`
    SELECT 
      b.id as bill_id,
      b.user_id,
      b.total_amount,
      b.status,
      b.created_at,
      bi.id as item_id,
      bi.product_id,
      bi.quantity,
      bi.unit_price,
      bi.subtotal,
      p.name as product_name,
      p.branch as product_branch
    FROM bills b
    LEFT JOIN bill_items bi ON b.id = bi.bill_id
    LEFT JOIN products p ON bi.product_id = p.id
    ORDER BY b.created_at DESC, bi.id
  `, [], (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }

    // Group items by bill
    const bills = {};
    rows.forEach(row => {
      if (!bills[row.bill_id]) {
        bills[row.bill_id] = {
          id: row.bill_id,
          user_id: row.user_id,
          total_amount: row.total_amount,
          status: row.status,
          created_at: row.created_at,
          branches: new Set(), // Track all branches in this bill
          items: []
        };
      }
      
      if (row.item_id) {
        bills[row.bill_id].items.push({
          id: row.item_id,
          product_id: row.product_id,
          product_name: row.product_name,
          quantity: row.quantity,
          unit_price: row.unit_price,
          subtotal: row.subtotal,
          branch: row.product_branch
        });
        
        // Add branch to the set
        if (row.product_branch) {
          bills[row.bill_id].branches.add(row.product_branch);
        }
      }
    });

    // Convert bills to final format
    const finalBills = Object.values(bills).map(bill => {
      const branchesArray = Array.from(bill.branches);
      return {
        ...bill,
        branch: branchesArray.length > 1 ? 'Mixed Branches' : (branchesArray[0] || 'N/A'),
        branches: undefined // Remove the Set from final output
      };
    });

    res.json(finalBills);
  });
});

app.get('/api/payments', (req, res) => {
  db.all('SELECT * FROM payments', [], (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json(rows);
  });
});

// API Routes for Categories
app.get('/api/categories', (req, res) => {
  db.all('SELECT * FROM categories ORDER BY name', [], (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json(rows);
  });
});

app.post('/api/categories', (req, res) => {
  const { name } = req.body;
  
  if (!name) {
    res.status(400).json({ error: 'Category name is required' });
    return;
  }

  db.run(
    'INSERT INTO categories (name) VALUES (?)',
    [name],
    function(err) {
      if (err) {
        if (err.message.includes('UNIQUE constraint failed')) {
          res.status(400).json({ error: 'Category already exists' });
        } else {
          res.status(500).json({ error: err.message });
        }
        return;
      }
      res.json({ 
        id: this.lastID,
        name: name,
        message: 'Category created successfully'
      });
    }
  );
});

// Update existing products
app.put('/api/products/:id', (req, res) => {
  const { id } = req.params;
  const { category, branch, shortcut } = req.body;
  
  if (!category || !branch || !shortcut) {
    res.status(400).json({ error: 'Category, branch, and shortcut are required' });
    return;
  }

  db.run(
    'UPDATE products SET category = ?, branch = ?, shortcut = ? WHERE id = ?',
    [category, branch, shortcut, id],
    function(err) {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      
      if (this.changes === 0) {
        res.status(404).json({ error: 'Product not found' });
        return;
      }
      
      res.json({ 
        message: 'Product updated successfully',
        productId: id
      });
    }
  );
});

// API Routes for Products
app.get('/api/products', (req, res) => {
  db.all('SELECT * FROM products', [], (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json(rows);
  });
});

app.post('/api/products', (req, res) => {
  const { name, category, branch, shortcut, price } = req.body;
  
  if (!name || !category || !branch || !shortcut || !price) {
    res.status(400).json({ error: 'Name, category, branch, shortcut and price are required' });
    return;
  }

  db.run(
    'INSERT INTO products (name, category, branch, shortcut, price) VALUES (?, ?, ?, ?, ?)',
    [name, category, branch, shortcut, price],
    function(err) {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      res.json({ 
        id: this.lastID,
        message: 'Product created successfully'
      });
    }
  );
});

app.delete('/api/products/:id', (req, res) => {
  const { id } = req.params;
  
  db.run('DELETE FROM products WHERE id = ?', [id], function(err) {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    
    if (this.changes === 0) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    
    res.json({ 
      message: 'Product deleted successfully',
      deletedId: id
    });
  });
});

// API Routes for Bill Items
app.get('/api/bill-items', (req, res) => {
  db.all('SELECT * FROM bill_items', [], (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json(rows);
  });
});

app.post('/api/bill-items', (req, res) => {
  const { bill_id, product_id, quantity, unit_price, subtotal } = req.body;
  
  if (!bill_id || !product_id || !quantity || !unit_price || !subtotal) {
    res.status(400).json({ error: 'All fields are required' });
    return;
  }

  db.run(
    'INSERT INTO bill_items (bill_id, product_id, quantity, unit_price, subtotal) VALUES (?, ?, ?, ?, ?)',
    [bill_id, product_id, quantity, unit_price, subtotal],
    function(err) {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      res.json({ 
        id: this.lastID,
        message: 'Bill item created successfully'
      });
    }
  );
});

app.get('/api/bill-items/:billId', (req, res) => {
  const { billId } = req.params;
  
  db.all(`
    SELECT bi.*, p.name as product_name 
    FROM bill_items bi 
    JOIN products p ON bi.product_id = p.id 
    WHERE bi.bill_id = ?
  `, [billId], (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json(rows);
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});

// Graceful shutdown
process.on('SIGINT', () => {
  db.close((err) => {
    if (err) {
      console.error('Error closing database:', err.message);
    } else {
      console.log('Database connection closed.');
    }
    process.exit(0);
  });
}); 