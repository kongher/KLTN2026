ALTER TABLE `bookings`
  ADD COLUMN `paymentMethod` ENUM('VNPAY', 'PAY_AT_SPA') NULL;
