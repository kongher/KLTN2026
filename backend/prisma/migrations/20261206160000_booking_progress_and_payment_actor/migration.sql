-- Booking progress stays separate from payment status. Existing rows keep their values.
ALTER TABLE `bookings`
  MODIFY `status` ENUM(
    'PENDING_PAYMENT',
    'PENDING',
    'CONFIRMED',
    'IN_PROGRESS',
    'COMPLETED',
    'CANCELLED',
    'REJECTED',
    'NO_SHOW'
  ) NOT NULL;

ALTER TABLE `payments`
  MODIFY `method` ENUM('VNPAY', 'CASH', 'BANK_TRANSFER', 'OTHER') NOT NULL;

ALTER TABLE `payments`
  ADD COLUMN `recordedById` CHAR(36) NULL,
  ADD COLUMN `note` VARCHAR(500) NULL,
  ADD COLUMN `idempotencyKey` VARCHAR(64) NULL,
  ADD COLUMN `bankVerified` BOOLEAN NOT NULL DEFAULT false;

CREATE UNIQUE INDEX `payments_idempotencyKey_key` ON `payments`(`idempotencyKey`);
CREATE INDEX `payments_recordedById_idx` ON `payments`(`recordedById`);

ALTER TABLE `payments`
  ADD CONSTRAINT `payments_recordedById_fkey`
  FOREIGN KEY (`recordedById`) REFERENCES `users`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;
