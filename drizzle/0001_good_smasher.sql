CREATE TABLE "budget_item_paid_occurrences" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"budget_item_id" integer NOT NULL,
	"date" date NOT NULL,
	"created_at" timestamp DEFAULT now(),
	CONSTRAINT "budget_item_paid_occurrences_user_id_budget_item_id_date_unique" UNIQUE("user_id","budget_item_id","date")
);
--> statement-breakpoint
ALTER TABLE "budget_categories" ALTER COLUMN "is_archived" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "budget_items" ALTER COLUMN "is_archived" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "spending_accounts" ALTER COLUMN "is_archived" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "spending_categories" ALTER COLUMN "is_archived" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "spending_top_up_occurences" ALTER COLUMN "is_archived" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "spending_top_up_occurences" ALTER COLUMN "is_executed" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "spending_top_ups" ALTER COLUMN "is_archived" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "spending_transactions" ALTER COLUMN "is_archived" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "budget_item_paid_occurrences" ADD CONSTRAINT "budget_item_paid_occurrences_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget_item_paid_occurrences" ADD CONSTRAINT "budget_item_paid_occurrences_budget_item_id_budget_items_id_fk" FOREIGN KEY ("budget_item_id") REFERENCES "public"."budget_items"("id") ON DELETE cascade ON UPDATE no action;