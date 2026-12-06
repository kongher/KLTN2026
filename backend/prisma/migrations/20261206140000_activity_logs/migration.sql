CREATE TABLE `activity_logs` (
    `id` CHAR(36) NOT NULL,
    `actorUserId` CHAR(36) NULL,
    `actorName` VARCHAR(150) NOT NULL,
    `actorEmail` VARCHAR(191) NULL,
    `actorRole` VARCHAR(20) NULL,
    `action` VARCHAR(40) NOT NULL,
    `category` VARCHAR(40) NOT NULL,
    `targetType` VARCHAR(40) NOT NULL,
    `targetId` VARCHAR(36) NULL,
    `targetLabel` VARCHAR(255) NOT NULL,
    `summary` VARCHAR(500) NOT NULL,
    `beforeData` JSON NULL,
    `afterData` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `activity_logs_category_createdAt_idx`(`category`, `createdAt`),
    INDEX `activity_logs_action_createdAt_idx`(`action`, `createdAt`),
    INDEX `activity_logs_targetType_targetId_idx`(`targetType`, `targetId`),
    INDEX `activity_logs_actorUserId_idx`(`actorUserId`),
    INDEX `activity_logs_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `activity_logs` ADD CONSTRAINT `activity_logs_actorUserId_fkey` FOREIGN KEY (`actorUserId`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
