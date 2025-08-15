# 🎨 Art Selling Platform

A full-stack web application for listing and selling art pieces with React frontend, Node.js backend, and MySQL database.

## ✨ Features

### 🎭 Customer Features

- Browse art listings with search and filters
- View detailed artwork information
- Add items to shopping cart
- Post ratings and reviews
- Secure checkout with Razorpay payment gateway
- View order history and track status

### 👨‍💼 Admin Features

- Comprehensive dashboard with metrics
- Manage artwork inventory (add, edit, delete)
- Process and manage orders
- User management and role control
- Review moderation
- Sales analytics and reporting

### 🔐 Authentication & Security

- JWT-based authentication
- Role-based access control
- Secure password hashing with bcrypt
- Protected API endpoints
- Input validation and sanitization

## 🛠️ Tech Stack

### Frontend

- **React 18** - Modern UI framework
- **Tailwind CSS** - Utility-first CSS framework
- **React Router** - Client-side routing
- **React Query** - Server state management
- **Zustand** - Client state management
- **React Hook Form** - Form handling
- **Lucide React** - Icon library

### Backend

- **Node.js** - JavaScript runtime
- **Express.js** - Web framework
- **MySQL** - Relational database
- **JWT** - Authentication tokens
- **bcryptjs** - Password hashing
- **Multer** - File upload handling
- **Razorpay** - Payment gateway

## 🚀 Quick Start

### Prerequisites

- Node.js (v16 or higher)
- MySQL (v8.0 or higher)
- npm or yarn package manager

### 1. Clone the Repository

```bash
git clone <repository-url>
cd art-selling-platform
```

### 2. Install Dependencies

```bash
# Install root dependencies
npm install

# Install backend dependencies
cd backend && npm install

# Install frontend dependencies
cd ../frontend && npm install

# Return to root
cd ..
```

### 3. Database Setup

1. Create a MySQL database:

```sql
CREATE DATABASE art_selling_db;
```

2. Copy environment file:

```bash
cd backend
cp env.example .env
```

3. Update `.env` with your database credentials:

```env
DB_HOST=localhost
DB_USER=your_username
DB_PASSWORD=your_password
DB_NAME=art_selling_db
DB_PORT=3306
```

### 4. Environment Configuration

Update the backend `.env` file with your API keys:

```env
# JWT Configuration
JWT_SECRET=your_super_secret_jwt_key_here
JWT_EXPIRES_IN=7d

# Razorpay Configuration (for payments)
RAZORPAY_KEY_ID=your_razorpay_key_id
RAZORPAY_KEY_SECRET=your_razorpay_key_secret

# Cloudinary Configuration (for image uploads)
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
```

### 5. Start the Application

#### Development Mode

```bash
# Start both frontend and backend
npm run dev

# Or start them separately:
npm run server    # Backend on port 5000
npm run client    # Frontend on port 3000
```

#### Production Mode

```bash
# Build frontend
npm run build

# Start production server
npm start
```

## 📁 Project Structure

```
art-selling-platform/
├── backend/                 # Node.js backend
│   ├── config/             # Database configuration
│   ├── middleware/         # Authentication middleware
│   ├── routes/             # API routes
│   ├── server.js           # Main server file
│   └── package.json
├── frontend/               # React frontend
│   ├── src/
│   │   ├── components/     # Reusable components
│   │   ├── pages/          # Page components
│   │   ├── stores/         # State management
│   │   ├── services/       # API services
│   │   └── App.jsx         # Main app component
│   ├── public/             # Static assets
│   └── package.json
├── package.json            # Root package.json
└── README.md
```

## 🔌 API Endpoints

### Authentication

- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `GET /api/auth/profile` - Get user profile
- `PUT /api/auth/profile` - Update profile
- `PUT /api/auth/change-password` - Change password

### Artworks

- `GET /api/art` - List artworks with filters
- `GET /api/art/:id` - Get artwork details
- `POST /api/art/:id/review` - Add review
- `GET /api/art/categories/list` - Get categories

### Cart

- `GET /api/cart` - Get user's cart
- `POST /api/cart/add` - Add to cart
- `PUT /api/cart/:id` - Update quantity
- `DELETE /api/cart/:id` - Remove item
- `GET /api/cart/summary` - Cart summary for checkout

### Orders

- `POST /api/orders` - Create order
- `GET /api/orders` - Get user's orders
- `GET /api/orders/:id` - Get order details
- `PUT /api/orders/:id/status` - Update order status (admin)

### Payment

- `POST /api/payment/create-order` - Create Razorpay order
- `POST /api/payment/verify` - Verify payment
- `GET /api/payment/status/:orderId` - Get payment status

### Admin

- `GET /api/admin/dashboard` - Admin dashboard stats
- `GET /api/admin/artworks` - Manage artworks
- `GET /api/admin/orders` - Manage orders
- `GET /api/admin/users` - Manage users

## 🎨 Customization

### Styling

- Modify `frontend/src/index.css` for global styles
- Update `frontend/tailwind.config.js` for theme customization
- Component-specific styles in individual component files

### Adding New Features

1. Create new API endpoints in `backend/routes/`
2. Add corresponding frontend pages in `frontend/src/pages/`
3. Update navigation in `frontend/src/components/Header.jsx`
4. Add routes in `frontend/src/App.jsx`

## 🔒 Security Features

- JWT token authentication
- Password hashing with bcrypt
- Input validation and sanitization
- CORS configuration
- Rate limiting
- Helmet security headers
- SQL injection prevention

## 📱 Responsive Design

The application is fully responsive and works on:

- Desktop computers
- Tablets
- Mobile phones
- All modern browsers

## 🚀 Deployment

### Backend Deployment

1. Set environment variables
2. Build and deploy to your server
3. Configure reverse proxy (nginx recommended)
4. Set up SSL certificate

### Frontend Deployment

1. Run `npm run build`
2. Deploy `dist` folder to your hosting service
3. Configure routing for SPA

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License.

## 🆘 Support

For support and questions:

- Create an issue in the repository
- Check the documentation
- Review the code comments

## 🔮 Future Enhancements

- [ ] Advanced search with AI recommendations
- [ ] Artist profiles and portfolios
- [ ] Auction system
- [ ] Social features and sharing
- [ ] Mobile app
- [ ] Multi-language support
- [ ] Advanced analytics dashboard
- [ ] Email notifications
- [ ] Wishlist functionality
- [ ] Bulk order management

---

**Happy coding! 🎨✨**
