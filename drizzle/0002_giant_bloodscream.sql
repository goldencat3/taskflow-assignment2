ALTER TABLE `users` MODIFY COLUMN `role` enum('user','member','admin') NOT NULL DEFAULT 'member';
UPDATE `users` SET `role` = 'member' WHERE `role` = 'user';
ALTER TABLE `users` MODIFY COLUMN `role` enum('member','admin') NOT NULL DEFAULT 'member';
