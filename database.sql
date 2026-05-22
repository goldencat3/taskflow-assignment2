-- TaskFlow Database Export
-- Schema DDL for MySQL

CREATE DATABASE IF NOT EXISTS `taskflow` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `taskflow`;

-- 1. Table structure for table `users`
DROP TABLE IF EXISTS `users`;
CREATE TABLE `users` (
  `id` int AUTO_INCREMENT NOT NULL,
  `openId` varchar(64) NOT NULL,
  `name` text DEFAULT NULL,
  `email` varchar(320) DEFAULT NULL,
  `loginMethod` varchar(64) DEFAULT NULL,
  `role` enum('member','admin') NOT NULL DEFAULT 'member',
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `lastSignedIn` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `users_id` PRIMARY KEY (`id`),
  CONSTRAINT `users_openId_unique` UNIQUE (`openId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Table structure for table `projects`
DROP TABLE IF EXISTS `projects`;
CREATE TABLE `projects` (
  `id` int AUTO_INCREMENT NOT NULL,
  `name` varchar(160) NOT NULL,
  `description` text DEFAULT NULL,
  `projectStatus` enum('planning','active','completed','archived') NOT NULL DEFAULT 'planning',
  `dueDate` timestamp NULL DEFAULT NULL,
  `createdByUserId` int NOT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `projects_id` PRIMARY KEY (`id`),
  CONSTRAINT `projects_createdByUserId_users_id_fk` FOREIGN KEY (`createdByUserId`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX `projects_status_idx` ON `projects` (`projectStatus`);
CREATE INDEX `projects_due_date_idx` ON `projects` (`dueDate`);
CREATE INDEX `projects_creator_idx` ON `projects` (`createdByUserId`);

-- 3. Table structure for table `project_members`
DROP TABLE IF EXISTS `project_members`;
CREATE TABLE `project_members` (
  `id` int AUTO_INCREMENT NOT NULL,
  `projectId` int NOT NULL,
  `userId` int NOT NULL,
  `projectMemberRole` enum('owner','manager','member') NOT NULL DEFAULT 'member',
  `joinedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `project_members_id` PRIMARY KEY (`id`),
  CONSTRAINT `project_members_project_user_unique` UNIQUE (`projectId`,`userId`),
  CONSTRAINT `project_members_projectId_projects_id_fk` FOREIGN KEY (`projectId`) REFERENCES `projects` (`id`) ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT `project_members_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX `project_members_project_idx` ON `project_members` (`projectId`);
CREATE INDEX `project_members_user_idx` ON `project_members` (`userId`);

-- 4. Table structure for table `tasks`
DROP TABLE IF EXISTS `tasks`;
CREATE TABLE `tasks` (
  `id` int AUTO_INCREMENT NOT NULL,
  `projectId` int NOT NULL,
  `title` varchar(200) NOT NULL,
  `description` text DEFAULT NULL,
  `taskStatus` enum('todo','in_progress','done') NOT NULL DEFAULT 'todo',
  `taskPriority` enum('low','medium','high') NOT NULL DEFAULT 'medium',
  `dueDate` timestamp NULL DEFAULT NULL,
  `assigneeUserId` int DEFAULT NULL,
  `createdByUserId` int NOT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `tasks_id` PRIMARY KEY (`id`),
  CONSTRAINT `tasks_projectId_projects_id_fk` FOREIGN KEY (`projectId`) REFERENCES `projects` (`id`) ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT `tasks_assigneeUserId_users_id_fk` FOREIGN KEY (`assigneeUserId`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE NO ACTION,
  CONSTRAINT `tasks_createdByUserId_users_id_fk` FOREIGN KEY (`createdByUserId`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX `tasks_project_idx` ON `tasks` (`projectId`);
CREATE INDEX `tasks_assignee_idx` ON `tasks` (`assigneeUserId`);
CREATE INDEX `tasks_status_idx` ON `tasks` (`taskStatus`);
CREATE INDEX `tasks_priority_idx` ON `tasks` (`taskPriority`);
CREATE INDEX `tasks_due_date_idx` ON `tasks` (`dueDate`);

-- 5. Table structure for table `comments`
DROP TABLE IF EXISTS `comments`;
CREATE TABLE `comments` (
  `id` int AUTO_INCREMENT NOT NULL,
  `taskId` int NOT NULL,
  `authorUserId` int NOT NULL,
  `content` text NOT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `comments_id` PRIMARY KEY (`id`),
  CONSTRAINT `comments_taskId_tasks_id_fk` FOREIGN KEY (`taskId`) REFERENCES `tasks` (`id`) ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT `comments_authorUserId_users_id_fk` FOREIGN KEY (`authorUserId`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX `comments_task_idx` ON `comments` (`taskId`);
CREATE INDEX `comments_author_idx` ON `comments` (`authorUserId`);
