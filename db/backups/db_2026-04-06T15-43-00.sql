-- MySQL dump 10.13  Distrib 8.0.45, for Linux (x86_64)
--
-- Host: localhost    Database: SmartPantry
-- ------------------------------------------------------
-- Server version	8.0.45

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `cuisines`
--

DROP TABLE IF EXISTS `cuisines`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `cuisines` (
  `id` smallint unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(60) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` text COLLATE utf8mb4_unicode_ci,
  `flag_emoji` varchar(8) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_cuisines_name` (`name`)
) ENGINE=InnoDB AUTO_INCREMENT=13 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `cuisines`
--

LOCK TABLES `cuisines` WRITE;
/*!40000 ALTER TABLE `cuisines` DISABLE KEYS */;
INSERT INTO `cuisines` VALUES (1,'Italian',NULL,'ðŸ‡®ðŸ‡¹'),(2,'Spanish',NULL,'ðŸ‡ªðŸ‡¸'),(3,'Mexican',NULL,'ðŸ‡²ðŸ‡½'),(4,'French',NULL,'ðŸ‡«ðŸ‡·'),(5,'Japanese',NULL,'ðŸ‡¯ðŸ‡µ'),(6,'Chinese',NULL,'ðŸ‡¨ðŸ‡³'),(7,'Indian',NULL,'ðŸ‡®ðŸ‡³'),(8,'Greek',NULL,'ðŸ‡¬ðŸ‡·'),(9,'American',NULL,'ðŸ‡ºðŸ‡¸'),(10,'Moroccan',NULL,'ðŸ‡²ðŸ‡¦'),(11,'Thai',NULL,'ðŸ‡¹ðŸ‡­'),(12,'Other',NULL,'ðŸŒ');
/*!40000 ALTER TABLE `cuisines` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `dietary_restrictions`
--

DROP TABLE IF EXISTS `dietary_restrictions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `dietary_restrictions` (
  `id` smallint unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(60) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'vegan, vegetarian, gluten-free, celiac, lactose-free, halal, kosherâ€¦',
  `description` text COLLATE utf8mb4_unicode_ci,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_dietary_name` (`name`)
) ENGINE=InnoDB AUTO_INCREMENT=10 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `dietary_restrictions`
--

LOCK TABLES `dietary_restrictions` WRITE;
/*!40000 ALTER TABLE `dietary_restrictions` DISABLE KEYS */;
INSERT INTO `dietary_restrictions` VALUES (1,'Vegan',NULL),(2,'Vegetarian',NULL),(3,'Gluten-Free / Celiac',NULL),(4,'Lactose-Free',NULL),(5,'Halal',NULL),(6,'Kosher',NULL),(7,'Nut-Free',NULL),(8,'Diabetic-Friendly',NULL),(9,'Low-Sodium',NULL);
/*!40000 ALTER TABLE `dietary_restrictions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `ingredients`
--

DROP TABLE IF EXISTS `ingredients`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `ingredients` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name_normalized` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'LOWER(TRIM(name)) â€“ used for dedup search',
  `category` varchar(60) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'dairy, vegetable, meat, grain, spiceâ€¦',
  `unit_type` enum('weight','volume','unit','other') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'unit',
  `default_unit` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'g',
  `image_url` varchar(512) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_ingredients_name_norm` (`name_normalized`),
  KEY `idx_ingredients_category` (`category`)
) ENGINE=InnoDB AUTO_INCREMENT=10 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `ingredients`
--

LOCK TABLES `ingredients` WRITE;
/*!40000 ALTER TABLE `ingredients` DISABLE KEYS */;
INSERT INTO `ingredients` VALUES (1,'Sugar','sugar','Goods','unit','kgs',NULL,'2026-03-10 09:06:25'),(2,'Tuna','tuna','Fish','unit','cans',NULL,'2026-03-10 09:23:15'),(3,'Rice','rice',NULL,'unit','cups',NULL,'2026-03-16 15:13:47'),(4,'Chicken','chicken',NULL,'unit','unit',NULL,'2026-03-16 15:14:14'),(5,'Basmati Rice','basmati rice','Rice','unit','kgs',NULL,'2026-03-16 15:25:11'),(6,'Jalapeno pepper','jalapeno pepper','Vegetables','unit','cans',NULL,'2026-03-16 16:29:51'),(7,'Milk','milk',NULL,'unit','liter',NULL,'2026-03-23 15:43:24'),(8,'Lettuce','lettuce','Vegetable','unit','kgs',NULL,'2026-04-06 14:18:30'),(9,'Egg','egg',NULL,'unit','unit',NULL,'2026-04-06 14:23:00');
/*!40000 ALTER TABLE `ingredients` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `notifications`
--

DROP TABLE IF EXISTS `notifications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `notifications` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int unsigned NOT NULL,
  `pantry_item_id` int unsigned DEFAULT NULL,
  `type` enum('low_stock','expiring_soon','recipe_suggestion','pantry_invite') COLLATE utf8mb4_unicode_ci NOT NULL,
  `message` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `is_read` tinyint(1) NOT NULL DEFAULT '0',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_notif_user_id` (`user_id`,`is_read`),
  KEY `idx_notif_item_id` (`pantry_item_id`),
  CONSTRAINT `fk_notif_item` FOREIGN KEY (`pantry_item_id`) REFERENCES `pantry_items` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_notif_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=19 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `notifications`
--

LOCK TABLES `notifications` WRITE;
/*!40000 ALTER TABLE `notifications` DISABLE KEYS */;
INSERT INTO `notifications` VALUES (12,2,3,'low_stock','Basmati Rice is low on stock. Only 1.000 kgs left.',0,'2026-03-16 16:21:25'),(13,3,3,'low_stock','Basmati Rice is low on stock. Only 1.000 kgs left.',1,'2026-03-16 16:21:25'),(14,2,4,'expiring_soon','Tuna expired 1221 days ago on 2022-12-02.',0,'2026-03-16 16:24:58'),(15,2,6,'expiring_soon','Jalapeno pepper expired 23 days ago on 2026-03-14.',0,'2026-03-16 16:29:51'),(16,3,7,'low_stock','Milk is low on stock. Only 1.000 liter left.',1,'2026-03-23 15:44:24'),(17,3,7,'expiring_soon','Milk expired 4 days ago on 2026-04-02.',0,'2026-04-06 14:06:08'),(18,2,9,'low_stock','Lettuce is low on stock. Only 1.000 kgs left.',0,'2026-04-06 14:18:31');
/*!40000 ALTER TABLE `notifications` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `pantries`
--

DROP TABLE IF EXISTS `pantries`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `pantries` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'My Pantry',
  `owner_id` int unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_pantries_owner` (`owner_id`),
  CONSTRAINT `fk_pantries_owner` FOREIGN KEY (`owner_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `pantries`
--

LOCK TABLES `pantries` WRITE;
/*!40000 ALTER TABLE `pantries` DISABLE KEYS */;
INSERT INTO `pantries` VALUES (1,'My Pantry',1,'2026-03-10 09:05:32','2026-03-10 09:05:32'),(2,'Basement closet',1,'2026-03-10 09:22:39','2026-03-10 09:22:39'),(3,'Prueba',1,'2026-03-16 15:10:19','2026-03-16 15:10:19'),(4,'My Pantry',2,'2026-03-16 15:18:45','2026-03-16 15:18:45'),(5,'My Pantry',3,'2026-03-16 15:19:29','2026-03-16 15:19:29'),(6,'Shared pantry test',3,'2026-03-16 15:19:56','2026-03-16 15:19:56'),(7,'Kitchen pantry',2,'2026-03-16 16:13:40','2026-03-16 16:13:40');
/*!40000 ALTER TABLE `pantries` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `pantry_invitations`
--

DROP TABLE IF EXISTS `pantry_invitations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `pantry_invitations` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `pantry_id` int unsigned NOT NULL,
  `invited_by` int unsigned NOT NULL,
  `invited_email` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `invite_token` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'secure random token sent by email',
  `role` enum('editor','viewer') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'editor',
  `status` enum('pending','accepted','declined','expired') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'pending',
  `expires_at` timestamp NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_invite_token` (`invite_token`),
  KEY `idx_pi_pantry_id` (`pantry_id`),
  KEY `fk_pi_inviter` (`invited_by`),
  CONSTRAINT `fk_pi_inviter` FOREIGN KEY (`invited_by`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_pi_pantry` FOREIGN KEY (`pantry_id`) REFERENCES `pantries` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `pantry_invitations`
--

LOCK TABLES `pantry_invitations` WRITE;
/*!40000 ALTER TABLE `pantry_invitations` DISABLE KEYS */;
INSERT INTO `pantry_invitations` VALUES (1,6,3,'prueba@smartpantry.com','oGMvFz6Pya1LO8e_Gn5IN1l5T29U3_CAPRpdH8lIhV0','viewer','accepted','2026-04-15 15:20:05','2026-03-16 15:20:05');
/*!40000 ALTER TABLE `pantry_invitations` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `pantry_items`
--

DROP TABLE IF EXISTS `pantry_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `pantry_items` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `pantry_id` int unsigned NOT NULL,
  `ingredient_id` int unsigned NOT NULL,
  `quantity` decimal(10,3) NOT NULL DEFAULT '0.000',
  `unit` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `low_stock_threshold` decimal(10,3) DEFAULT NULL COMMENT 'trigger notification below this value',
  `expiration_date` date DEFAULT NULL,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_pantry_ingredient` (`pantry_id`,`ingredient_id`),
  KEY `idx_pi_ingredient_id` (`ingredient_id`),
  CONSTRAINT `fk_pi2_ingredient` FOREIGN KEY (`ingredient_id`) REFERENCES `ingredients` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_pi2_pantry` FOREIGN KEY (`pantry_id`) REFERENCES `pantries` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=10 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `pantry_items`
--

LOCK TABLES `pantry_items` WRITE;
/*!40000 ALTER TABLE `pantry_items` DISABLE KEYS */;
INSERT INTO `pantry_items` VALUES (1,1,1,2.000,'kgs',1.000,'2027-03-02','2026-03-10 09:06:25'),(2,2,2,4.000,'cans',2.000,'2027-06-05','2026-03-10 09:23:15'),(3,6,5,1.000,'kgs',1.000,'2027-02-01','2026-03-16 15:25:11'),(4,4,2,2.000,'cans',1.000,'2022-12-02','2026-03-16 16:21:03'),(6,4,6,5.000,'cans',3.000,'2026-03-14','2026-03-16 16:30:34'),(7,5,7,1.000,'liter',1.000,'2026-04-02','2026-03-23 15:44:24'),(8,6,2,3.000,'fillets',1.000,'2026-04-10','2026-04-06 14:07:58'),(9,4,8,1.000,'kgs',1.000,'2026-05-01','2026-04-06 14:18:31');
/*!40000 ALTER TABLE `pantry_items` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `pantry_members`
--

DROP TABLE IF EXISTS `pantry_members`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `pantry_members` (
  `pantry_id` int unsigned NOT NULL,
  `user_id` int unsigned NOT NULL,
  `role` enum('owner','editor','viewer') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'editor',
  `joined_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`pantry_id`,`user_id`),
  KEY `idx_pm_user_id` (`user_id`),
  CONSTRAINT `fk_pm_pantry` FOREIGN KEY (`pantry_id`) REFERENCES `pantries` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_pm_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `pantry_members`
--

LOCK TABLES `pantry_members` WRITE;
/*!40000 ALTER TABLE `pantry_members` DISABLE KEYS */;
INSERT INTO `pantry_members` VALUES (1,1,'owner','2026-03-10 09:05:32'),(2,1,'owner','2026-03-10 09:22:39'),(3,1,'owner','2026-03-16 15:10:19'),(4,2,'owner','2026-03-16 15:18:45'),(5,3,'owner','2026-03-16 15:19:29'),(6,2,'editor','2026-03-16 15:23:57'),(6,3,'owner','2026-03-16 15:19:56'),(7,2,'owner','2026-03-16 16:13:40');
/*!40000 ALTER TABLE `pantry_members` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `recipe_dietary`
--

DROP TABLE IF EXISTS `recipe_dietary`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `recipe_dietary` (
  `recipe_id` int unsigned NOT NULL,
  `dietary_restriction_id` smallint unsigned NOT NULL,
  PRIMARY KEY (`recipe_id`,`dietary_restriction_id`),
  KEY `fk_rd_dietary` (`dietary_restriction_id`),
  CONSTRAINT `fk_rd_dietary` FOREIGN KEY (`dietary_restriction_id`) REFERENCES `dietary_restrictions` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_rd_recipe` FOREIGN KEY (`recipe_id`) REFERENCES `recipes` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `recipe_dietary`
--

LOCK TABLES `recipe_dietary` WRITE;
/*!40000 ALTER TABLE `recipe_dietary` DISABLE KEYS */;
/*!40000 ALTER TABLE `recipe_dietary` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `recipe_ingredients`
--

DROP TABLE IF EXISTS `recipe_ingredients`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `recipe_ingredients` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `recipe_id` int unsigned NOT NULL,
  `ingredient_id` int unsigned NOT NULL,
  `quantity` decimal(10,3) NOT NULL,
  `unit` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `is_optional` tinyint(1) NOT NULL DEFAULT '0',
  `notes` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_recipe_ingredient` (`recipe_id`,`ingredient_id`),
  KEY `idx_ri_ingredient_id` (`ingredient_id`),
  CONSTRAINT `fk_ri_ingredient` FOREIGN KEY (`ingredient_id`) REFERENCES `ingredients` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_ri_recipe` FOREIGN KEY (`recipe_id`) REFERENCES `recipes` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `recipe_ingredients`
--

LOCK TABLES `recipe_ingredients` WRITE;
/*!40000 ALTER TABLE `recipe_ingredients` DISABLE KEYS */;
INSERT INTO `recipe_ingredients` VALUES (2,1,3,2.000,'cups',0,NULL),(3,1,4,1.000,'unit',0,NULL),(4,2,7,1.000,'liter',0,NULL),(5,3,9,2.000,'unit',0,NULL);
/*!40000 ALTER TABLE `recipe_ingredients` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `recipes`
--

DROP TABLE IF EXISTS `recipes`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `recipes` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int unsigned NOT NULL,
  `title` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` text COLLATE utf8mb4_unicode_ci,
  `instructions` longtext COLLATE utf8mb4_unicode_ci NOT NULL,
  `prep_time_minutes` smallint unsigned DEFAULT NULL,
  `cook_time_minutes` smallint unsigned DEFAULT NULL,
  `servings` tinyint unsigned NOT NULL DEFAULT '1',
  `cuisine_id` smallint unsigned DEFAULT NULL,
  `image_url` varchar(512) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `is_published` tinyint(1) NOT NULL DEFAULT '0' COMMENT 'visible to other users',
  `is_deleted` tinyint(1) NOT NULL DEFAULT '0' COMMENT 'soft delete',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_recipes_user_id` (`user_id`),
  KEY `idx_recipes_cuisine_id` (`cuisine_id`),
  KEY `idx_recipes_published` (`is_published`,`is_deleted`),
  CONSTRAINT `fk_recipes_cuisine` FOREIGN KEY (`cuisine_id`) REFERENCES `cuisines` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_recipes_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `recipes`
--

LOCK TABLES `recipes` WRITE;
/*!40000 ALTER TABLE `recipes` DISABLE KEYS */;
INSERT INTO `recipes` VALUES (1,1,'Chicken with rice','Chicken and rice','1. Chicken\n2. Rice',30,10,4,NULL,NULL,1,0,'2026-03-16 15:13:47','2026-03-16 15:15:43'),(2,3,'Test','Test dish','Cook',20,20,3,NULL,NULL,0,0,'2026-03-23 15:43:43','2026-03-23 15:43:43'),(3,3,'Omelette','French omelette','Test',5,10,2,NULL,NULL,1,0,'2026-04-06 14:23:00','2026-04-06 14:23:10');
/*!40000 ALTER TABLE `recipes` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `stock_exports`
--

DROP TABLE IF EXISTS `stock_exports`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `stock_exports` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int unsigned NOT NULL,
  `pantry_id` int unsigned NOT NULL,
  `format` enum('csv','json','pdf') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'csv',
  `file_url` varchar(512) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `status` enum('pending','processing','completed','failed') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'pending',
  `error_msg` text COLLATE utf8mb4_unicode_ci,
  `requested_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `completed_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_se_user_id` (`user_id`),
  KEY `idx_se_pantry_id` (`pantry_id`),
  CONSTRAINT `fk_se_pantry` FOREIGN KEY (`pantry_id`) REFERENCES `pantries` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_se_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `stock_exports`
--

LOCK TABLES `stock_exports` WRITE;
/*!40000 ALTER TABLE `stock_exports` DISABLE KEYS */;
INSERT INTO `stock_exports` VALUES (1,1,1,'csv','/api/stock-exports/1/download','completed',NULL,'2026-03-10 09:44:50','2026-03-10 09:44:51'),(2,1,1,'csv','/api/stock-exports/2/download','completed',NULL,'2026-03-10 09:45:25','2026-03-10 09:45:25'),(3,3,5,'csv','/api/stock-exports/3/download','completed',NULL,'2026-03-16 15:26:35','2026-03-16 15:26:35'),(4,2,4,'csv','/api/stock-exports/4/download','completed',NULL,'2026-03-16 15:31:55','2026-03-16 15:31:55'),(5,2,4,'csv','/api/stock-exports/5/download','completed',NULL,'2026-03-16 15:33:11','2026-03-16 15:33:12'),(6,2,4,'csv','/api/stock-exports/6/download','completed',NULL,'2026-03-16 15:33:41','2026-03-16 15:33:42'),(7,3,5,'csv','/api/stock-exports/7/download','completed',NULL,'2026-04-06 14:11:10','2026-04-06 14:11:11'),(8,3,5,'csv','/api/stock-exports/8/download','completed',NULL,'2026-04-06 14:27:50','2026-04-06 14:27:51');
/*!40000 ALTER TABLE `stock_exports` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `supermarket_prices`
--

DROP TABLE IF EXISTS `supermarket_prices`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `supermarket_prices` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `supermarket_id` int unsigned NOT NULL,
  `ingredient_id` int unsigned NOT NULL,
  `product_name` varchar(200) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'brand or product label',
  `price` decimal(8,2) NOT NULL COMMENT 'price in EUR',
  `package_quantity` decimal(10,3) NOT NULL DEFAULT '1.000' COMMENT 'size of the package',
  `package_unit` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'kg, L, unitâ€¦',
  `price_per_unit` decimal(10,4) GENERATED ALWAYS AS ((`price` / `package_quantity`)) STORED COMMENT 'computed: EUR per base unit',
  `product_url` varchar(512) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `last_updated` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_sm_price` (`supermarket_id`,`ingredient_id`),
  KEY `idx_sp_ingredient_id` (`ingredient_id`),
  KEY `idx_sp_price` (`ingredient_id`,`price_per_unit`),
  CONSTRAINT `fk_sp_ingredient` FOREIGN KEY (`ingredient_id`) REFERENCES `ingredients` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_sp_supermarket` FOREIGN KEY (`supermarket_id`) REFERENCES `supermarkets` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `supermarket_prices`
--

LOCK TABLES `supermarket_prices` WRITE;
/*!40000 ALTER TABLE `supermarket_prices` DISABLE KEYS */;
/*!40000 ALTER TABLE `supermarket_prices` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `supermarkets`
--

DROP TABLE IF EXISTS `supermarkets`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `supermarkets` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `chain_name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'Mercadona, Lidl, Carrefourâ€¦',
  `branch_name` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `address` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `city` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `country` char(2) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ES',
  `latitude` decimal(10,8) DEFAULT NULL,
  `longitude` decimal(11,8) DEFAULT NULL,
  `website_url` varchar(512) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_sm_geo` (`latitude`,`longitude`),
  KEY `idx_sm_city` (`city`,`country`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `supermarkets`
--

LOCK TABLES `supermarkets` WRITE;
/*!40000 ALTER TABLE `supermarkets` DISABLE KEYS */;
/*!40000 ALTER TABLE `supermarkets` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `user_sessions`
--

DROP TABLE IF EXISTS `user_sessions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `user_sessions` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int unsigned NOT NULL,
  `access_token_hash` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'SHA-256 of JWT / opaque token',
  `refresh_token_hash` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `ip_address` varchar(45) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `user_agent` varchar(512) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `expires_at` timestamp NOT NULL,
  `revoked` tinyint(1) NOT NULL DEFAULT '0',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_sessions_access_token` (`access_token_hash`),
  UNIQUE KEY `uq_sessions_refresh_token` (`refresh_token_hash`),
  KEY `idx_sessions_user_id` (`user_id`),
  CONSTRAINT `fk_sessions_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=13 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `user_sessions`
--

LOCK TABLES `user_sessions` WRITE;
/*!40000 ALTER TABLE `user_sessions` DISABLE KEYS */;
INSERT INTO `user_sessions` VALUES (1,1,'0c5aba101ae34d98988f141cd5512fe3c32955fba2289c8b54a7a90f4192b0c6','aaf24e33c4186cb217b024772f5dec3fc49c9351aa59f851213035a9908ce7d1',NULL,NULL,'2026-04-09 09:05:33',1,'2026-03-10 09:05:32'),(2,2,'92deade9175d2a455338567927143c207344a79810f70c026f4d0948d2de53e8','b98b31e3c8fc696604bf97e6513b9dc5bdd4ef1489810eecbceeac8ac5ec45da',NULL,NULL,'2026-04-15 15:18:46',1,'2026-03-16 15:18:45'),(3,3,'646a3f401b1991ca55536d910e397bd7ee722970a37c84dc023b60130d2dc727','aa8a80fdc048f0f82f559f9b015cf3eb9423779fbf3b7f104b3b3e7d3eaac9b6',NULL,NULL,'2026-04-15 15:19:29',1,'2026-03-16 15:19:29'),(4,2,'7c5236ec6387c9f37e8185d7adf17620011c9f1e4a1cb7b1e714fc738ea6ddfd','32a5b10492d69c2575645e7731c42d738a170c25fbf9b0a1fd8ec3da512b50b7',NULL,NULL,'2026-04-15 15:20:32',1,'2026-03-16 15:20:32'),(5,3,'2dae92b087df7b4f7596dc8a62e1470c9d3b0610e28f6b953be2bb1002db2e76','80c3486dc63e89e33bf0e4c115174a54ba5cf10ed925682be14098ad80c6045d',NULL,NULL,'2026-04-15 15:25:29',1,'2026-03-16 15:25:28'),(6,2,'451439b89d7f6384a2e9081fffeb8570716a732471adf89fa65afb508d054435','0d9e62b76850884ddd1a7550418ca17e76104ba28e7b137f736987ae8ba87eb7',NULL,NULL,'2026-04-15 15:28:10',0,'2026-03-16 15:28:10'),(7,2,'8e4ec7e548500a602a32c29f41fd644e68642d5f7c1b4e69f889ced28b3095ee','82bf9091e994e7d58f36b6b6688df46b542709f9d2a1e3a46833f1b2b2f605f4',NULL,NULL,'2026-04-15 15:39:12',1,'2026-03-16 15:39:11'),(8,3,'a7dd18a3a84abecfd3e81a47ffa666e3257b96792b36ee027436609252112198','969ffabb7dc12399f94211c4c393e19a8f6af4364f61795bdbf8fc1026181d51',NULL,NULL,'2026-04-22 15:42:04',1,'2026-03-23 15:42:04'),(9,2,'bda5214f034e3b7ed46749b5f8b4ee3ae07f6baebfc3404668afd75cd5bb4b4b','6b3942c41ba00ab891d2290aa9d753cb29b4ad5949a71317a4e473e6910579c3',NULL,NULL,'2026-05-06 14:06:50',1,'2026-04-06 14:06:50'),(10,3,'acfd3586c11b49e5eb436fa5c4b5f37ebdc3d67a9bb3204145e2b90c1e00c9a4','aec911e7177f13cc035f4b1f97e37b5e265dc351fa50692ca38145bdb3436335',NULL,NULL,'2026-05-06 14:08:15',1,'2026-04-06 14:08:15'),(11,2,'d6f53186c2d0e5879529da28566243380c1022f82bf9a8e8bcead5f288b72402','8920e32be63a6819b52bbccc9af3a1b88e56fef25659e89c2c886b9ee97d737f',NULL,NULL,'2026-05-06 14:17:01',1,'2026-04-06 14:17:00'),(12,3,'e4e7cc6ef6268fcffb2440faf1e5494cf5aff9d95f820a4555aa5aa195fc15d6','d4095eaba0267c4d89293b20972ac00844d7eedde825835a7ee0b9746257c8df',NULL,NULL,'2026-05-06 14:20:00',0,'2026-04-06 14:19:59');
/*!40000 ALTER TABLE `user_sessions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `users`
--

DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `username` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `password_hash` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'bcrypt / argon2 hash',
  `full_name` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `avatar_url` varchar(512) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `email_verified` tinyint(1) NOT NULL DEFAULT '0',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_username` (`username`),
  UNIQUE KEY `uq_users_email` (`email`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `users`
--

LOCK TABLES `users` WRITE;
/*!40000 ALTER TABLE `users` DISABLE KEYS */;
INSERT INTO `users` VALUES (1,'kevinfalcon','kevinfalconarmas@gmail.com','pbkdf2_sha256$310000$37896c3bb660d42783643633a65b55f2$80334dc4f18a9750629784620126659d29b7d4b746354f7f03e12371ecccb1fc','Kevin Falcón',NULL,1,0,'2026-03-10 09:05:32','2026-03-10 09:05:32'),(2,'prueba','prueba@smartpantry.com','pbkdf2_sha256$310000$488dde5b326bd13addf4bb27baf24c6d$e742b1b97b8857423467cc872c5caae0c1ac1a27a17680c787fa88ac33989280','Prueba',NULL,1,0,'2026-03-16 15:18:45','2026-03-16 15:18:45'),(3,'prueba2','prueba2@smartpantry.com','pbkdf2_sha256$310000$eba2ada9944555637955f8f709114421$cddd043ad968a2ffb89e3a5d58689266c66e4167590fcc7f2c45b28289efb3bf','Prueba 2',NULL,1,0,'2026-03-16 15:19:29','2026-03-16 15:19:29');
/*!40000 ALTER TABLE `users` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Temporary view structure for view `v_cheapest_ingredient_source`
--

DROP TABLE IF EXISTS `v_cheapest_ingredient_source`;
/*!50001 DROP VIEW IF EXISTS `v_cheapest_ingredient_source`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `v_cheapest_ingredient_source` AS SELECT 
 1 AS `ingredient_id`,
 1 AS `ingredient_name`,
 1 AS `supermarket_id`,
 1 AS `supermarket_name`,
 1 AS `price_per_unit`,
 1 AS `package_unit`,
 1 AS `product_name`,
 1 AS `city`,
 1 AS `latitude`,
 1 AS `longitude`*/;
SET character_set_client = @saved_cs_client;

--
-- Temporary view structure for view `v_low_stock_items`
--

DROP TABLE IF EXISTS `v_low_stock_items`;
/*!50001 DROP VIEW IF EXISTS `v_low_stock_items`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `v_low_stock_items` AS SELECT 
 1 AS `pantry_item_id`,
 1 AS `pantry_id`,
 1 AS `user_id`,
 1 AS `ingredient_name`,
 1 AS `quantity`,
 1 AS `unit`,
 1 AS `low_stock_threshold`*/;
SET character_set_client = @saved_cs_client;

--
-- Temporary view structure for view `v_recipes_feasible`
--

DROP TABLE IF EXISTS `v_recipes_feasible`;
/*!50001 DROP VIEW IF EXISTS `v_recipes_feasible`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `v_recipes_feasible` AS SELECT 
 1 AS `recipe_id`,
 1 AS `title`,
 1 AS `pantry_id`,
 1 AS `total_ingredients`,
 1 AS `covered_ingredients`*/;
SET character_set_client = @saved_cs_client;

--
-- Final view structure for view `v_cheapest_ingredient_source`
--

/*!50001 DROP VIEW IF EXISTS `v_cheapest_ingredient_source`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = latin1 */;
/*!50001 SET character_set_results     = latin1 */;
/*!50001 SET collation_connection      = latin1_swedish_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY DEFINER */
/*!50001 VIEW `v_cheapest_ingredient_source` AS select `sp`.`ingredient_id` AS `ingredient_id`,`i`.`name` AS `ingredient_name`,`sp`.`supermarket_id` AS `supermarket_id`,`s`.`chain_name` AS `supermarket_name`,`sp`.`price_per_unit` AS `price_per_unit`,`sp`.`package_unit` AS `package_unit`,`sp`.`product_name` AS `product_name`,`s`.`city` AS `city`,`s`.`latitude` AS `latitude`,`s`.`longitude` AS `longitude` from ((`supermarket_prices` `sp` join `ingredients` `i` on((`i`.`id` = `sp`.`ingredient_id`))) join `supermarkets` `s` on((`s`.`id` = `sp`.`supermarket_id`))) where (`sp`.`price_per_unit` = (select min(`sp2`.`price_per_unit`) from `supermarket_prices` `sp2` where (`sp2`.`ingredient_id` = `sp`.`ingredient_id`))) */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `v_low_stock_items`
--

/*!50001 DROP VIEW IF EXISTS `v_low_stock_items`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = latin1 */;
/*!50001 SET character_set_results     = latin1 */;
/*!50001 SET collation_connection      = latin1_swedish_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY DEFINER */
/*!50001 VIEW `v_low_stock_items` AS select `pi`.`id` AS `pantry_item_id`,`pi`.`pantry_id` AS `pantry_id`,`pm`.`user_id` AS `user_id`,`i`.`name` AS `ingredient_name`,`pi`.`quantity` AS `quantity`,`pi`.`unit` AS `unit`,`pi`.`low_stock_threshold` AS `low_stock_threshold` from ((`pantry_items` `pi` join `ingredients` `i` on((`i`.`id` = `pi`.`ingredient_id`))) join `pantry_members` `pm` on((`pm`.`pantry_id` = `pi`.`pantry_id`))) where ((`pi`.`low_stock_threshold` is not null) and (`pi`.`quantity` <= `pi`.`low_stock_threshold`)) */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `v_recipes_feasible`
--

/*!50001 DROP VIEW IF EXISTS `v_recipes_feasible`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = latin1 */;
/*!50001 SET character_set_results     = latin1 */;
/*!50001 SET collation_connection      = latin1_swedish_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY DEFINER */
/*!50001 VIEW `v_recipes_feasible` AS select `r`.`id` AS `recipe_id`,`r`.`title` AS `title`,`pm`.`pantry_id` AS `pantry_id`,count(`ri`.`id`) AS `total_ingredients`,sum((case when ((`pi`.`quantity` >= `ri`.`quantity`) or (`ri`.`is_optional` = true)) then 1 else 0 end)) AS `covered_ingredients` from (((`recipes` `r` join `recipe_ingredients` `ri` on((`ri`.`recipe_id` = `r`.`id`))) join `pantry_members` `pm` on((1 = 1))) left join `pantry_items` `pi` on(((`pi`.`ingredient_id` = `ri`.`ingredient_id`) and (`pi`.`pantry_id` = `pm`.`pantry_id`)))) where (`r`.`is_deleted` = false) group by `r`.`id`,`r`.`title`,`pm`.`pantry_id` having (`covered_ingredients` = `total_ingredients`) */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-04-06 14:42:46
