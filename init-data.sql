-- This file seeds the database with initial data.
-- Use `npx wrangler d1 execute food-order-db --file=./init-data.sql` to apply it.

-- Delete existing data to prevent conflicts
DELETE FROM Settings;
DELETE FROM Menu;

-- Insert Settings
INSERT INTO Settings (Key, Value) VALUES
('RestaurantName', 'FoodOrder Express'),
('DeliveryFee', '3.99'),
('TaxRate', '0.08'),
('MinOrder', '10.00'),
('Currency', '$');

-- Insert Menu Items
-- Note: The original 'Customizations' string has been converted to a JSON array format for better structure.
INSERT INTO Menu (ID, Category, Name, Description, Price, ImageURL, Available, Customizations) VALUES
('M001','Pizza','Margherita','Classic tomato sauce with mozzarella cheese and fresh basil',12.99,'https://placehold.co/400x280/FF6347/fff?text=Margherita',1,'[{"name":"Extra Cheese","price":2.00},{"name":"Olives","price":1.50},{"name":"Mushrooms","price":1.50}]'),
('M002','Pizza','Pepperoni','Generous pepperoni slices on classic tomato base',14.99,'https://placehold.co/400x280/FF4500/fff?text=Pepperoni',1,'[{"name":"Extra Cheese","price":2.00},{"name":"Jalapeños","price":1.00},{"name":"Double Pepperoni","price":3.00}]'),
('M003','Pizza','BBQ Chicken','Grilled chicken, BBQ sauce, red onion, cilantro',15.99,'https://placehold.co/400x280/D2691E/fff?text=BBQ+Chicken',1,'[{"name":"Extra Cheese","price":2.00},{"name":"Bacon","price":2.50},{"name":"Pineapple","price":1.50}]'),
('M004','Burgers','Classic Burger','Beef patty, lettuce, tomato, pickles, special sauce',10.99,'https://placehold.co/400x280/8B4513/fff?text=Classic+Burger',1,'[{"name":"Extra Patty","price":4.00},{"name":"Bacon","price":2.00},{"name":"Avocado","price":1.50},{"name":"Cheese","price":1.00}]'),
('M005','Burgers','Chicken Burger','Crispy chicken fillet with coleslaw and mayo',11.99,'https://placehold.co/400x280/DAA520/fff?text=Chicken+Burger',1,'[{"name":"Cheese","price":1.00},{"name":"Bacon","price":2.00},{"name":"Jalapeños","price":1.00}]'),
('M006','Pasta','Spaghetti Bolognese','Rich meat sauce over al dente spaghetti',13.49,'https://placehold.co/400x280/CD5C5C/fff?text=Bolognese',1,'[{"name":"Extra Meat","price":3.00},{"name":"Parmesan","price":1.50},{"name":"Garlic Bread","price":2.50}]'),
('M007','Pasta','Chicken Alfredo','Creamy alfredo sauce with grilled chicken',14.49,'https://placehold.co/400x280/FFDAB9/333?text=Alfredo',1,'[{"name":"Extra Chicken","price":3.00},{"name":"Shrimp","price":4.00},{"name":"Broccoli","price":1.50}]'),
('M008','Salads','Caesar Salad','Romaine, croutons, parmesan, caesar dressing',9.99,'https://placehold.co/400x280/228B22/fff?text=Caesar+Salad',1,'[{"name":"Grilled Chicken","price":3.00},{"name":"Shrimp","price":4.00},{"name":"Avocado","price":1.50}]'),
('M009','Drinks','Lemonade','Fresh-squeezed lemonade with mint',3.99,'https://placehold.co/400x280/FFD700/333?text=Lemonade',1,'[{"name":"Extra Large","price":1.50},{"name":"Add Ginger","price":0.50}]'),
('M010','Drinks','Iced Coffee','Cold brew coffee with cream',4.49,'https://placehold.co/400x280/4B3621/fff?text=Iced+Coffee',1,'[{"name":"Extra Shot","price":1.00},{"name":"Vanilla Syrup","price":0.75},{"name":"Oat Milk","price":0.50}]'),
('M011','Desserts','Chocolate Cake','Rich double chocolate layered cake',7.99,'https://placehold.co/400x280/3C1414/fff?text=Choco+Cake',1,'[{"name":"Ice Cream Scoop","price":2.00},{"name":"Whipped Cream","price":1.00}]'),
('M012','Desserts','Tiramisu','Classic Italian coffee-flavored dessert',8.49,'https://placehold.co/400x280/D2B48C/333?text=Tiramisu',1,'[{"name":"Extra Large","price":3.00},{"name":"Espresso Shot","price":1.00}]'),
('M013','Sides','French Fries','Crispy golden fries with ketchup',4.99,'https://placehold.co/400x280/FFD700/333?text=Fries',1,'[{"name":"Cheese Sauce","price":1.50},{"name":"Truffle Oil","price":2.00},{"name":"Chili","price":1.00}]'),
('M014','Sides','Garlic Bread','Toasted bread with garlic butter and herbs',5.49,'https://placehold.co/400x280/DEB887/333?text=Garlic+Bread',1,'[{"name":"Extra Cheese","price":1.50},{"name":"Marinara Dip","price":1.00}]');
