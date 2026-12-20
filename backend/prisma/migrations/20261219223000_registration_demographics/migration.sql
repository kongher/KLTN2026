-- AlterTable
ALTER TABLE `registration_otps`
    ADD COLUMN `dateOfBirth` DATE NULL,
    ADD COLUMN `gender` VARCHAR(20) NULL;
