-- AlterEnum / new booking status (MySQL: modify enum)
ALTER TABLE `bookings` MODIFY `status` ENUM('PENDING_PAYMENT', 'PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED', 'REJECTED') NOT NULL DEFAULT 'PENDING_PAYMENT';

ALTER TABLE `bookings`
  ADD COLUMN `paymentStatus` ENUM('UNPAID', 'PARTIALLY_PAID', 'PAID', 'REFUNDED', 'PARTIALLY_REFUNDED') NOT NULL DEFAULT 'UNPAID',
  ADD COLUMN `paidAmount` DECIMAL(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN `remainingAmount` DECIMAL(12, 2) NOT NULL DEFAULT 0;

UPDATE `bookings`
SET
  `remainingAmount` = `totalPrice` - `paidAmount`,
  `paymentStatus` = 'PAID',
  `paidAmount` = `totalPrice`,
  `remainingAmount` = 0
WHERE `status` IN ('CONFIRMED', 'COMPLETED');

UPDATE `bookings`
SET `remainingAmount` = `totalPrice`
WHERE `status` IN ('PENDING', 'PENDING_PAYMENT', 'REJECTED', 'CANCELLED');

CREATE TABLE `payments` (
  `id` CHAR(36) NOT NULL,
  `bookingId` CHAR(36) NOT NULL,
  `amount` DECIMAL(12, 2) NOT NULL,
  `method` ENUM('VNPAY', 'CASH') NOT NULL,
  `paymentType` ENUM('FULL', 'DEPOSIT', 'REMAINDER') NOT NULL,
  `status` ENUM('PENDING', 'SUCCESS', 'FAILED', 'CANCELLED', 'EXPIRED') NOT NULL DEFAULT 'PENDING',
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`),
  INDEX `payments_bookingId_idx`(`bookingId`),
  INDEX `payments_status_idx`(`status`),
  INDEX `payments_method_idx`(`method`),
  CONSTRAINT `payments_bookingId_fkey` FOREIGN KEY (`bookingId`) REFERENCES `bookings`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `payment_transactions` (
  `id` CHAR(36) NOT NULL,
  `paymentId` CHAR(36) NOT NULL,
  `transactionRef` VARCHAR(100) NOT NULL,
  `transactionNo` VARCHAR(64) NULL,
  `bankCode` VARCHAR(32) NULL,
  `responseCode` VARCHAR(8) NULL,
  `transactionStatus` VARCHAR(8) NULL,
  `amount` DECIMAL(12, 2) NOT NULL,
  `paidAt` DATETIME(3) NULL,
  `rawQuery` JSON NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE INDEX `payment_transactions_transactionRef_key`(`transactionRef`),
  INDEX `payment_transactions_paymentId_idx`(`paymentId`),
  CONSTRAINT `payment_transactions_paymentId_fkey` FOREIGN KEY (`paymentId`) REFERENCES `payments`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE INDEX `bookings_paymentStatus_idx` ON `bookings`(`paymentStatus`);