ALTER TABLE `bookings`
  ADD COLUMN `cancelReason` VARCHAR(500) NULL,
  ADD COLUMN `cancelledById` CHAR(36) NULL,
  ADD COLUMN `cancelledByRole` ENUM('CUSTOMER', 'STAFF', 'ADMIN') NULL,
  ADD COLUMN `cancelledAt` DATETIME(3) NULL;

CREATE INDEX `bookings_cancelledById_idx` ON `bookings`(`cancelledById`);

ALTER TABLE `bookings`
  ADD CONSTRAINT `bookings_cancelledById_fkey`
  FOREIGN KEY (`cancelledById`) REFERENCES `users`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;
