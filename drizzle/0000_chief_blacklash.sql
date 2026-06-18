CREATE TABLE `stock_discrepancies` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`sku` text NOT NULL,
	`quantity` integer NOT NULL,
	`discrepancy_date` text NOT NULL,
	`issue_type` text NOT NULL,
	`reported_by` text DEFAULT 'Warehouse' NOT NULL,
	`warehouse_note` text DEFAULT '' NOT NULL,
	`office_note` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'logged' NOT NULL,
	`office_seen_at` text,
	`dealt_with_at` text,
	`stock_taken_out_quantity` integer DEFAULT 0 NOT NULL,
	`stock_taken_out_at` text,
	`stock_taken_out_by` text DEFAULT '' NOT NULL,
	`stock_taken_out_note` text DEFAULT '' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `stock_discrepancies_date_idx` ON `stock_discrepancies` (`discrepancy_date`,`id`);--> statement-breakpoint
CREATE TABLE `stock_discrepancy_events` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`discrepancy_id` integer NOT NULL,
	`event_type` text NOT NULL,
	`actor` text DEFAULT '' NOT NULL,
	`quantity` integer,
	`note` text DEFAULT '' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `stock_discrepancy_events_record_idx` ON `stock_discrepancy_events` (`discrepancy_id`,`created_at`,`id`);