-- =====================================================================
-- Dane przykladowe - tylko do lokalnego rozwoju. NIE importowac na produkcji.
-- Konta testowe: admin@example.com, manager@example.com, user@example.com
-- Haslo wszystkich kont: haslo123
-- Import: Docker robi to sam przy pierwszym "npm run db:up",
--         albo w konsoli: mysql -u root -p < backend/example_data.sql
-- =====================================================================

USE `inwentarz`;

INSERT INTO `user` (`id`, `email`, `role_id`, `password_hash`) VALUES
    (1, 'admin@example.com', 1, '$2b$12$jEwCpJHymN9eTsWlBJbEAe4FDrnPS0K6UZ183ZTs9X//H6EhOnbK6'),
    (2, 'manager@example.com', 2, '$2b$12$jEwCpJHymN9eTsWlBJbEAe4FDrnPS0K6UZ183ZTs9X//H6EhOnbK6'),
    (3, 'user@example.com', 3, '$2b$12$jEwCpJHymN9eTsWlBJbEAe4FDrnPS0K6UZ183ZTs9X//H6EhOnbK6');

INSERT INTO `item`
    (`inventory_number`, `manufacturer`, `model`, `purchase_date`,
     `purchase_price`, `location_id`, `status_id`, `assigned_to`) VALUES
    ('INV-2024-001', 'Dell', 'Latitude 5540', '2024-03-12', 4899.00, 1, 1, 3),
    ('INV-2024-002', 'HP', 'LaserJet M404dn', '2024-05-20', 1299.00, 1, 1, 2),
    ('INV-2023-017', 'Lenovo', 'ThinkPad T14', '2023-11-04', 5450.00, 3, 3, 1),
    ('INV-2022-009', 'Samsung', 'S24R350', '2022-06-30', 699.00, 2, 2, 3),
    ('INV-2024-003', 'Dell', 'Latitude 5540', '2024-01-15', 4899.00, 1, 1, 1),
    ('INV-2024-004', 'Apple', 'MacBook Pro 16', '2024-02-10', 11999.00, 1, 1, 2),
    ('INV-2024-005', 'Lenovo', 'ThinkPad L15', '2024-02-28', 4200.00, 2, 1, 3),
    ('INV-2024-006', 'HP', 'ProBook 450 G9', '2024-03-05', 3850.00, 1, 1, 1),
    ('INV-2024-007', 'Dell', 'UltraSharp U2723QE', '2024-03-18', 2499.00, 1, 1, 3),
    ('INV-2024-008', 'Logitech', 'MX Master 3S', '2024-03-18', 450.00, 1, 1, 3),
    ('INV-2024-009', 'LG', '27GP850-B', '2024-04-02', 1599.00, 2, 1, 2),
    ('INV-2024-010', 'Asus', 'ExpertBook B1', '2024-04-12', 3199.00, 3, 1, 1),
    ('INV-2024-011', 'Apple', 'iPad Air 5', '2024-05-01', 3499.00, 1, 1, 2),
    ('INV-2024-012', 'Dell', 'PowerEdge R750', '2024-05-15', 28500.00, 2, 1, 3),
    ('INV-2024-013', 'Cisco', 'Catalyst 9200', '2024-05-18', 8900.00, 3, 1, 1),
    ('INV-2024-014', 'HP', 'EliteBook 840 G10', '2024-06-01', 6200.00, 1, 1, 2),
    ('INV-2024-015', 'Samsung', 'ViewFinity S8', '2024-06-10', 1899.00, 3, 1, 3),
    ('INV-2024-016', 'Keychron', 'K8 Pro', '2024-06-12', 499.00, 1, 1, 2),
    ('INV-2024-017', 'Synology', 'DiskStation DS923+', '2024-06-25', 3150.00, 2, 1, 1),
    ('INV-2024-018', 'Dell', 'Latitude 3540', '2024-07-02', 3600.00, 2, 1, 3),
    ('INV-2024-019', 'Epson', 'EcoTank L3251', '2024-07-11', 849.00, 2, 1, 2),
    ('INV-2024-020', 'Lenovo', 'ThinkCentre M70q', '2024-07-20', 2950.00, 1, 1, 1),
    ('INV-2024-021', 'APC', 'Smart-UPS 1500VA', '2024-08-01', 2600.00, 3, 1, 2),
    ('INV-2024-022', 'Apple', 'Mac mini M2', '2024-08-14', 3299.00, 1, 1, 3),
    ('INV-2024-023', 'Iiyama', 'ProLite XUB2792', '2024-09-03', 799.00, 3, 1, 1),
    ('INV-2024-024', 'Jabra', 'Evolve2 65', '2024-09-18', 950.00, 1, 1, 3),
    ('INV-2024-025', 'MikroTik', 'RouterBOARD RB5009', '2024-10-05', 990.00, 2, 1, 2),
    ('INV-2024-026', 'Dell', 'Precision 3581', '2024-10-22', 8400.00, 1, 1, 1);
    
INSERT INTO `audit_log` (`item_id`, `user_id`, `action_id`, `details`) VALUES
    (1, 1, 1, 'Dodano sprzet do ewidencji'),
    (1, 1, 4, 'Przypisano do uzytkownika o id 3'),
    (4, 2, 6, 'Zmiana statusu: active -> in_repair');
