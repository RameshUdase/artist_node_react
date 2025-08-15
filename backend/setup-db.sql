-- Art Selling Platform Database Setup
-- Run this script in your MySQL database

-- Create database (if not exists)
CREATE DATABASE IF NOT EXISTS art_selling_db;
USE art_selling_db;

-- Create admin user (password: admin123)
INSERT INTO users (name, email, password, role, phone, address) VALUES 
('Admin User', 'admin@artgallery.com', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'admin', '+91 98765 43210', '123 Admin Street, Mumbai, Maharashtra 400001');

-- Insert sample categories
INSERT INTO artworks (title, description, artist_name, category, medium, dimensions, price, stock_quantity, image_url, status) VALUES
('Abstract Harmony', 'A vibrant abstract painting featuring bold colors and dynamic brushstrokes that create a sense of movement and energy.', 'Priya Sharma', 'Abstract', 'Acrylic on Canvas', '36" x 48"', 25000.00, 1, 'https://images.unsplash.com/photo-1541961017774-22349e4a1262?w=500', 'available'),
('Mountain Serenity', 'A serene landscape painting capturing the peaceful beauty of mountain ranges at sunset with warm, golden tones.', 'Rajesh Kumar', 'Landscape', 'Oil on Canvas', '24" x 36"', 18000.00, 1, 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=500', 'available'),
('Urban Dreams', 'A contemporary cityscape painting showing the hustle and bustle of modern urban life with geometric forms.', 'Anita Patel', 'Contemporary', 'Mixed Media', '40" x 30"', 32000.00, 1, 'https://images.unsplash.com/photo-1449824913935-59a10b8d2000?w=500', 'available'),
('Floral Elegance', 'A delicate watercolor painting of blooming flowers with soft, pastel colors and intricate details.', 'Meera Singh', 'Floral', 'Watercolor on Paper', '20" x 16"', 12000.00, 1, 'https://images.unsplash.com/photo-1490750967868-88aa4486c946?w=500', 'available'),
('Portrait of Wisdom', 'A realistic portrait painting capturing the character and wisdom in an elderly person\'s face.', 'Vikram Malhotra', 'Portrait', 'Oil on Canvas', '30" x 24"', 28000.00, 1, 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=500', 'available'),
('Ocean Waves', 'A dynamic seascape painting showing the power and beauty of ocean waves with dramatic lighting.', 'Sunita Reddy', 'Seascape', 'Acrylic on Canvas', '48" x 36"', 22000.00, 1, 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=500', 'available');

-- Insert sample reviews
INSERT INTO reviews (user_id, artwork_id, rating, comment) VALUES
(1, 1, 5, 'Beautiful abstract piece with amazing colors!'),
(1, 2, 4, 'Very peaceful landscape, perfect for my living room.'),
(1, 3, 5, 'Contemporary and stylish, exactly what I was looking for.'),
(1, 4, 4, 'Delicate and elegant floral painting.'),
(1, 5, 5, 'Incredible portrait with so much character.'),
(1, 6, 4, 'Dynamic seascape that brings the ocean to life.');

-- Note: The password hash above is for 'admin123'
-- You can change this by updating the password field with a new bcrypt hash
