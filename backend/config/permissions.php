<?php

/*
|--------------------------------------------------------------------------
| Role & Permission Catalog (FR-M1-03)
|--------------------------------------------------------------------------
|
| Each permission belongs to a module and maps to the staff roles that
| have it by default. Administrators can override these defaults per
| permission from the "Roles & Permissions" page; overrides are stored
| in gym_profiles.settings.role_permissions as [permission => [roles]].
|
| 'admin' and 'owner' always have every permission.
|
*/

$staff = ['admin', 'owner', 'manager', 'reception', 'cashier', 'trainer', 'auditor'];
$finance = ['admin', 'owner', 'manager', 'reception', 'cashier', 'auditor'];
$directory = ['admin', 'owner', 'manager', 'reception', 'auditor'];
$management = ['admin', 'owner', 'manager'];
$frontDesk = ['admin', 'owner', 'manager', 'reception', 'trainer'];
$classesAudience = ['admin', 'owner', 'manager', 'reception', 'trainer', 'member'];

return [
    'roles' => [
        'admin' => 'Administrator',
        'owner' => 'Owner',
        'manager' => 'Manager',
        'reception' => 'Reception / Accounts',
        'cashier' => 'Cashier',
        'trainer' => 'Trainer',
        'auditor' => 'Auditor',
        'member' => 'Member',
    ],

    'super_roles' => ['admin', 'owner'],

    // permission => [module, label, default roles]
    'permissions' => [
        // Access control
        'access.checkin' => ['Access', 'Check-in desk', $frontDesk],
        'access.manage' => ['Access', 'Manage roles & permissions', ['admin', 'owner']],

        // Members
        'members.view' => ['Members', 'View members', [...$directory, 'trainer']],
        'members.create' => ['Members', 'Register / invite members', ['admin', 'owner', 'manager', 'reception']],
        'members.edit' => ['Members', 'Edit members', ['admin', 'owner', 'manager', 'reception']],
        'members.delete' => ['Members', 'Delete members', ['admin', 'owner', 'manager', 'reception']],

        // Plans & subscriptions
        'plans.view' => ['Plans', 'View rate plans', [...$directory, 'trainer', 'member']],
        'plans.manage' => ['Plans', 'Create / edit rate plans', $management],
        'subscriptions.view' => ['Plans', 'View subscriptions', $directory],

        // Billing
        'invoices.view' => ['Billing', 'View invoices', $finance],
        'invoices.create' => ['Billing', 'Create & send invoices', ['admin', 'owner', 'manager', 'reception']],
        'invoices.void' => ['Billing', 'Cancel invoices', $management],
        'payments.view' => ['Billing', 'View payments', $finance],
        'payments.create' => ['Billing', 'Record & send payments', ['admin', 'owner', 'manager', 'reception', 'cashier']],
        'payments.reverse' => ['Billing', 'Reverse payments', $management],
        'billing.adjust' => ['Billing', 'Post account adjustments (credit/debit)', $management],
        'statements.view' => ['Billing', 'View member statements', $finance],

        // Attendance & progress
        'attendance.view' => ['Attendance', 'View attendance', ['admin', 'owner', 'manager', 'trainer']],
        'attendance.manage' => ['Attendance', 'Record attendance', ['admin', 'owner', 'manager', 'trainer']],
        'progress.view' => ['Progress', 'View progress', ['admin', 'owner', 'manager', 'trainer']],
        'progress.manage' => ['Progress', 'Manage goals, entries & reports', ['admin', 'owner', 'manager', 'trainer']],

        // Classes, trainers & bookings
        'classes.view' => ['Classes', 'View classes', $classesAudience],
        'classes.manage' => ['Classes', 'Manage classes', $management],
        'trainers.view' => ['Trainers', 'View trainers', $classesAudience],
        'trainers.manage' => ['Trainers', 'Manage trainer profiles', $management],
        'trainers.rate' => ['Trainers', 'Rate trainers', $classesAudience],
        'bookings.view' => ['Bookings', 'View bookings', $classesAudience],
        'bookings.manage' => ['Bookings', 'Create & update bookings', $classesAudience],

        // Staff & system
        'staff.view' => ['Staff', 'View staff accounts', $management],
        'staff.manage' => ['Staff', 'Manage staff accounts', $management],
        'logs.view' => ['System', 'View activity logs', ['admin', 'owner', 'manager', 'auditor']],
        'reports.view' => ['Reports', 'View reports', ['admin', 'owner', 'manager', 'auditor']],
        'reports.export' => ['Reports', 'Export reports (CSV/PDF)', ['admin', 'owner', 'manager', 'auditor']],
        'messages.view' => ['Messages', 'View message log', ['admin', 'owner', 'manager', 'reception', 'cashier', 'auditor']],
        'messages.manage' => ['Messages', 'Retry failed messages', ['admin', 'owner', 'manager', 'reception', 'cashier']],
        'messages.templates' => ['Messages', 'Manage message templates', $management],
        'settings.manage' => ['System', 'Manage gym settings', ['admin', 'owner']],
        'system.manage' => ['System', 'System health & backups', ['admin', 'owner']],
    ],
];
