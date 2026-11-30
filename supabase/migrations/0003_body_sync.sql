-- Allow body measurements to back up through the sync table.
alter table user_records drop constraint user_records_store_check;
alter table user_records add constraint user_records_store_check
  check (store in ('programmes','enrolments','gyms','machines','sessions','sets','twinges','settings','body'));
