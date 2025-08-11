# Billing System

A comprehensive billing management system built with Node.js, Express, and SQLite.

## Features

- **Admin Panel**: Create and manage bills, view dashboard statistics
- **User Portal**: View bills, make payments, check payment history
- **Real-time Dashboard**: Track users, bills, payments, and revenue
- **Payment Processing**: Support for multiple payment methods
- **Responsive Design**: Modern UI that works on all devices

## Project Structure

```
billing-app/
├── public/
│   ├── index.html      # Landing page
│   ├── admin.html      # Admin interface
│   ├── user.html       # User interface
│   └── script.js       # Frontend JavaScript
├── server.js           # Express server
├── db/
│   └── billing.db      # SQLite database
├── package.json        # Dependencies
└── README.md          # This file
```

## Installation

1. Navigate to the project directory:
   ```bash
   cd billing-app
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the server:
   ```bash
   npm start
   ```

   Or for development with auto-restart:
   ```bash
   npm run dev
   ```

4. Open your browser and visit:
   - Home: http://localhost:3000
   - Admin Panel: http://localhost:3000/admin
   - User Portal: http://localhost:3000/user

## API Endpoints

### Bills
- `GET /api/bills` - Get all bills
- `POST /api/bills` - Create a new bill

### Users
- `GET /api/users` - Get all users

### Payments
- `GET /api/payments` - Get all payments
- `POST /api/payments` - Create a new payment

## Database Schema

### Users Table
- `id` (INTEGER PRIMARY KEY)
- `username` (TEXT UNIQUE)
- `email` (TEXT UNIQUE)
- `role` (TEXT DEFAULT 'user')
- `created_at` (DATETIME)

### Bills Table
- `id` (INTEGER PRIMARY KEY)
- `user_id` (INTEGER, FOREIGN KEY)
- `amount` (REAL)
- `description` (TEXT)
- `status` (TEXT DEFAULT 'pending')
- `due_date` (DATE)
- `created_at` (DATETIME)

### Payments Table
- `id` (INTEGER PRIMARY KEY)
- `bill_id` (INTEGER, FOREIGN KEY)
- `amount` (REAL)
- `payment_date` (DATETIME)
- `payment_method` (TEXT)

## Usage

### Admin Panel
1. Create new bills by filling out the form
2. View all bills in the table
3. Monitor dashboard statistics

### User Portal
1. View your bills and payment history
2. Make payments for pending bills
3. Track your account balance

## Technologies Used

- **Backend**: Node.js, Express.js
- **Database**: SQLite3
- **Frontend**: HTML5, CSS3, JavaScript (ES6+)
- **Styling**: Custom CSS with gradients and modern design

## Development

To add new features:

1. **Backend**: Add new routes in `server.js`
2. **Frontend**: Update HTML files and `script.js`
3. **Database**: Modify the `initializeDatabase()` function in `server.js`

## License

ISC License 