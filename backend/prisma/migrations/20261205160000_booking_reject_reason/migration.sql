ALTER TABLE `bookings`
  ADD COLUMN `rejectReason` VARCHAR(500) NULL,
  ADD COLUMN `rejectedById` CHAR(36) NULL,
  ADD COLUMN `rejectedByRole` ENUM('CUSTOMER', 'STAFF', 'ADMIN') NULL,
  ADD COLUMN `rejectedAt` DATETIME(3) NULL;

CREATE INDEX `bookings_rejectedById_idx` ON `bookings`(`rejectedById`);

ALTER TABLE `bookings`
  ADD CONSTRAINT `bookings_rejectedById_fkey`
  FOREIGN KEY (`rejectedById`) REFERENCES `users`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;
