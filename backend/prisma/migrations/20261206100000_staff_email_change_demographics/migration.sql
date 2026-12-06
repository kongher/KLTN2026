-- AlterTable
ALTER TABLE `staff`
    ADD COLUMN `dateOfBirth` DATE NULL,
    ADD COLUMN `gender` VARCHAR(20) NULL;

-- CreateTable
CREATE TABLE `email_change_otps` (
    `id` CHAR(36) NOT NULL,
    `userId` CHAR(36) NOT NULL,
    `newEmail` VARCHAR(191) NOT NULL,
    `otpHash` VARCHAR(64) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `usedAt` DATETIME(3) NULL,
    `failedAttempts` INTEGER NOT NULL DEFAULT 0,
    `sendCount` INTEGER NOT NULL DEFAULT 1,
    `lastSentAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `requestedById` CHAR(36) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `email_change_otps_userId_idx`(`userId`),
    INDEX `email_change_otps_newEmail_idx`(`newEmail`),
    INDEX `email_change_otps_userId_usedAt_idx`(`userId`, `usedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `email_change_otps` ADD CONSTRAINT `email_change_otps_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
