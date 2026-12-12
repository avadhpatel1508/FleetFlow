# FleetFlow

FleetFlow is a comprehensive fleet management system built using the MERN stack (MongoDB, Express, React, Node.js) along with Vite, Tailwind CSS, and Socket.io for real-time updates.

## Table of Contents
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Prerequisites](#prerequisites)
- [Installation and Setup](#installation-and-setup)
- [Environment Variables](#environment-variables)
- [Running the Application](#running-the-application)
- [Seeding the Database](#seeding-the-database)

## Features
- Real-time fleet tracking and updates (Socket.io)
- Secure user authentication and authorization (JWT)
- Email notifications (Nodemailer)
- Responsive UI built with React and Tailwind CSS
- Data visualization using Recharts
- PDF generation for reports

## Tech Stack
- **Frontend:** React (v19), Vite, Tailwind CSS, React Router, React Query, Framer Motion, Recharts, Socket.io-client
- **Backend:** Node.js, Express, MongoDB (Mongoose), Socket.io, JWT, bcryptjs, Nodemailer

## Prerequisites
Before you begin, ensure you have met the following requirements:
- **Node.js** (v20.19+ or v22.12+)
- **MongoDB** (Local instance or MongoDB Atlas cluster)

## Installation and Setup

1. **Clone the repository** (if you haven't already):
   ```bash
   git clone <repository-url>
   cd FleetFlow
   ```

2. **Install Backend Dependencies:**
   ```bash
   cd backend
   npm install
   ```

3. **Install Frontend Dependencies:**
   ```bash
   cd ../frontend
   npm install
   ```

## Environment Variables

You will need to create `.env` files in both the `backend` and `frontend` directories.

### Backend `.env`
Create a file named `.env` in the `backend/` directory and add the following variables:

```env
# Server Port
PORT=5000

# Environment Mode (development or production)
NODE_ENV=development

# MongoDB Connection String
MONGO_URI=your_mongodb_connection_string

# JSON Web Token Secret
JWT_SECRET=your_jwt_secret_key
JWT_EXPIRE=30d

# Optional private code for registering staff accounts
STAFF_SIGNUP_CODE=your_private_staff_signup_code

# Nodemailer Email Configuration
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_email_app_password

# Frontend URL for CORS and Email Links
FRONTEND_URL=http://localhost:5173
```

Driver accounts can register directly. Staff registration requires the private `STAFF_SIGNUP_CODE` configured on the backend. Existing staff accounts can continue to sign in.

### Frontend `.env`
Create a file named `.env` in the `frontend/` directory and add the following variables:

```env
# Backend API URL
VITE_API_URL=http://localhost:5000/api

# Backend Socket.io URL
VITE_SOCKET_URL=http://localhost:5000
```

## Running the Application

### 1. Start the Backend Server
In a new terminal window, navigate to the `backend` directory and start the server in development mode:
```bash
cd backend
npm run dev
```
The backend server will run on `http://localhost:5000`.

### 2. Start the Frontend Development Server
In another terminal window, navigate to the `frontend` directory and start Vite:
```bash
cd frontend
npm run dev
```
The frontend will be accessible at `http://localhost:5173`.

## Seeding the Database
If you need to populate the database with initial dummy data, you can run the seed script from the backend:
```bash
cd backend
npm run seed
```

---
**Note:** Ensure your MongoDB instance is running and accessible via the `MONGO_URI` before starting the backend server or seeding the database.
