-- Add category code (admin-defined, unique via uppercase storage)
ALTER TABLE `service_categories` ADD COLUMN `code` VARCHAR(50) NULL;

UPDATE `service_categories`
SET `code` = CASE
  WHEN `name` = 'Chăm sóc da mặt' THEN 'DA-MAT'
  WHEN `name` = 'Massage & thư giãn' THEN 'MASSAGE'
  WHEN `name` = 'Chăm sóc body' THEN 'BODY'
  WHEN `name` = 'Nối mi' THEN 'NOI-MI'
  ELSE UPPER(CONCAT('CAT-', SUBSTRING(REPLACE(`id`, '-', ''), 1, 8)))
END
WHERE `code` IS NULL;

ALTER TABLE `service_categories` MODIFY `code` VARCHAR(50) NOT NULL;

CREATE UNIQUE INDEX `service_categories_code_key` ON `service_categories`(`code`);
