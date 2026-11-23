-- phpMyAdmin SQL Dump
-- version 5.2.3
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Generation Time: Nov 23, 2026 at 07:38 AM
-- Server version: 10.11.19-MariaDB
-- PHP Version: 8.5.13

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `modgym_db`
--

-- --------------------------------------------------------

--
-- Table structure for table `gyms`
--

CREATE TABLE `gyms` (
  `id` int(11) NOT NULL,
  `name` varchar(100) DEFAULT NULL,
  `detail` varchar(255) DEFAULT NULL,
  `open_hours` varchar(100) DEFAULT NULL,
  `pos_x` decimal(5,2) DEFAULT NULL,
  `pos_y` decimal(5,2) DEFAULT NULL,
  `map_url` varchar(255) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `gyms`
--

INSERT INTO `gyms` (`id`, `name`, `detail`, `open_hours`, `pos_x`, `pos_y`, `map_url`) VALUES
(1, 'KMUTT Fitness (The Catalyst)', 'ชั้น 1 อาคาร 190 ปี มจธ. (นักศึกษาเข้าฟรี)', 'จ.-ศ. 07:00 - 20:00 น.', 57.03, 38.81, 'https://maps.google.com/?q=KMUTT+Bangmod'),
(2, 'สนามกีฬากลางแจ้ง มจธ.', 'ลู่วิ่ง สนามฟุตบอล ฟุตซอล หน้าอาคาร 190 ปี', 'ทุกวัน 06:00 - 21:00 น.', 59.88, 42.01, 'https://maps.google.com/?q=สนามกีฬา+มจธ+บางมด'),
(3, 'สวนธนบุรีรมย์', 'ถนนพุทธบูชา เส้นทางวิ่งและเครื่องออกกำลังกาย', 'ทุกวัน 05:00 - 21:00 น.', 47.90, 41.33, 'https://maps.google.com/?q=สวนธนบุรีรมย์');

--
-- Indexes for dumped tables
--

--
-- Indexes for table `gyms`
--
ALTER TABLE `gyms`
  ADD PRIMARY KEY (`id`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `gyms`
--
ALTER TABLE `gyms`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
