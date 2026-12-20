-- Bookings no longer wait on a payment-method step.
UPDATE `bookings`
SET `status` = 'PENDING'
WHERE `status` = 'PENDING_PAYMENT';

UPDATE `payments`
SET `status` = 'CANCELLED'
WHERE `method` = 'VNPAY' AND `status` = 'PENDING';

ALTER TABLE `bookings` MODIFY `status` ENUM('PENDING_PAYMENT', 'PENDING', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'REJECTED', 'NO_SHOW') NOT NULL DEFAULT 'PENDING';
