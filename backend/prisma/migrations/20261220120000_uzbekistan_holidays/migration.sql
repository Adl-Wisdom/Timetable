-- Uzbekistan public holidays used by AI schedule generation.
CREATE TABLE `Holiday` (
    `id` CHAR(36) NOT NULL,
    `date` DATE NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `nameUz` VARCHAR(191) NULL,
    `country` VARCHAR(191) NOT NULL DEFAULT 'UZ',
    `source` VARCHAR(191) NOT NULL DEFAULT 'UZ_OFFICIAL',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Holiday_date_country_key`(`date`, `country`),
    INDEX `Holiday_date_idx`(`date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO `Holiday` (`id`, `date`, `name`, `nameUz`, `country`, `source`, `createdAt`, `updatedAt`) VALUES
(UUID(), '2025-01-01', 'New Year', 'Yangi yil', 'UZ', 'UZ_OFFICIAL', NOW(3), NOW(3)),
(UUID(), '2025-03-08', 'International Women''s Day', 'Xalqaro xotin-qizlar kuni', 'UZ', 'UZ_OFFICIAL', NOW(3), NOW(3)),
(UUID(), '2025-03-21', 'Navruz', 'Navro''z', 'UZ', 'UZ_OFFICIAL', NOW(3), NOW(3)),
(UUID(), '2025-03-30', 'Ramadan Hayit', 'Ramazon hayiti', 'UZ', 'UZ_OFFICIAL', NOW(3), NOW(3)),
(UUID(), '2025-05-09', 'Day of Remembrance and Honour', 'Xotira va qadrlash kuni', 'UZ', 'UZ_OFFICIAL', NOW(3), NOW(3)),
(UUID(), '2025-06-06', 'Qurbon Hayit', 'Qurbon hayiti', 'UZ', 'UZ_OFFICIAL', NOW(3), NOW(3)),
(UUID(), '2025-09-01', 'Independence Day', 'Mustaqillik kuni', 'UZ', 'UZ_OFFICIAL', NOW(3), NOW(3)),
(UUID(), '2025-10-01', 'Teachers and Mentors Day', 'O''qituvchi va murabbiylar kuni', 'UZ', 'UZ_OFFICIAL', NOW(3), NOW(3)),
(UUID(), '2025-12-08', 'Constitution Day', 'Konstitutsiya kuni', 'UZ', 'UZ_OFFICIAL', NOW(3), NOW(3)),

(UUID(), '2026-01-01', 'New Year', 'Yangi yil', 'UZ', 'UZ_OFFICIAL', NOW(3), NOW(3)),
(UUID(), '2026-01-02', 'Additional day off', 'Qo''shimcha dam olish kuni', 'UZ', 'UZ_OFFICIAL', NOW(3), NOW(3)),
(UUID(), '2026-01-03', 'Additional day off', 'Qo''shimcha dam olish kuni', 'UZ', 'UZ_OFFICIAL', NOW(3), NOW(3)),
(UUID(), '2026-03-08', 'International Women''s Day', 'Xalqaro xotin-qizlar kuni', 'UZ', 'UZ_OFFICIAL', NOW(3), NOW(3)),
(UUID(), '2026-03-09', 'Day off moved from 8 March', '8-martdan ko''chirilgan dam olish kuni', 'UZ', 'UZ_OFFICIAL', NOW(3), NOW(3)),
(UUID(), '2026-03-20', 'Ramadan Hayit', 'Ramazon hayiti', 'UZ', 'UZ_OFFICIAL', NOW(3), NOW(3)),
(UUID(), '2026-03-21', 'Navruz', 'Navro''z', 'UZ', 'UZ_OFFICIAL', NOW(3), NOW(3)),
(UUID(), '2026-03-23', 'Day off moved from 21 March', '21-martdan ko''chirilgan dam olish kuni', 'UZ', 'UZ_OFFICIAL', NOW(3), NOW(3)),
(UUID(), '2026-05-09', 'Day of Remembrance and Honour', 'Xotira va qadrlash kuni', 'UZ', 'UZ_OFFICIAL', NOW(3), NOW(3)),
(UUID(), '2026-05-11', 'Day off moved from 9 May', '9-maydan ko''chirilgan dam olish kuni', 'UZ', 'UZ_OFFICIAL', NOW(3), NOW(3)),
(UUID(), '2026-05-27', 'Qurbon Hayit', 'Qurbon hayiti', 'UZ', 'UZ_OFFICIAL', NOW(3), NOW(3)),
(UUID(), '2026-05-28', 'Additional day off', 'Qo''shimcha dam olish kuni', 'UZ', 'UZ_OFFICIAL', NOW(3), NOW(3)),
(UUID(), '2026-05-29', 'Additional day off', 'Qo''shimcha dam olish kuni', 'UZ', 'UZ_OFFICIAL', NOW(3), NOW(3)),
(UUID(), '2026-05-30', 'Additional day off', 'Qo''shimcha dam olish kuni', 'UZ', 'UZ_OFFICIAL', NOW(3), NOW(3)),
(UUID(), '2026-09-01', 'Independence Day', 'Mustaqillik kuni', 'UZ', 'UZ_OFFICIAL', NOW(3), NOW(3)),
(UUID(), '2026-10-01', 'Teachers and Mentors Day', 'O''qituvchi va murabbiylar kuni', 'UZ', 'UZ_OFFICIAL', NOW(3), NOW(3)),
(UUID(), '2026-12-08', 'Constitution Day', 'Konstitutsiya kuni', 'UZ', 'UZ_OFFICIAL', NOW(3), NOW(3)),

(UUID(), '2027-01-01', 'New Year', 'Yangi yil', 'UZ', 'UZ_OFFICIAL', NOW(3), NOW(3)),
(UUID(), '2027-03-08', 'International Women''s Day', 'Xalqaro xotin-qizlar kuni', 'UZ', 'UZ_OFFICIAL', NOW(3), NOW(3)),
(UUID(), '2027-03-09', 'Ramadan Hayit', 'Ramazon hayiti', 'UZ', 'UZ_EXPECTED', NOW(3), NOW(3)),
(UUID(), '2027-03-21', 'Navruz', 'Navro''z', 'UZ', 'UZ_OFFICIAL', NOW(3), NOW(3)),
(UUID(), '2027-05-09', 'Day of Remembrance and Honour', 'Xotira va qadrlash kuni', 'UZ', 'UZ_OFFICIAL', NOW(3), NOW(3)),
(UUID(), '2027-05-16', 'Qurbon Hayit', 'Qurbon hayiti', 'UZ', 'UZ_EXPECTED', NOW(3), NOW(3)),
(UUID(), '2027-09-01', 'Independence Day', 'Mustaqillik kuni', 'UZ', 'UZ_OFFICIAL', NOW(3), NOW(3)),
(UUID(), '2027-10-01', 'Teachers and Mentors Day', 'O''qituvchi va murabbiylar kuni', 'UZ', 'UZ_OFFICIAL', NOW(3), NOW(3)),
(UUID(), '2027-12-08', 'Constitution Day', 'Konstitutsiya kuni', 'UZ', 'UZ_OFFICIAL', NOW(3), NOW(3));
