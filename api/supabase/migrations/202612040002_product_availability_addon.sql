-- Coming soon / sold out status and one optional paid add-on per product.
-- Run once in the Supabase SQL editor. Safe to run again.
alter table public.products add column if not exists availability text not null default 'available'
  check (availability in ('available', 'coming_soon', 'sold_out'));
alter table public.products add column if not exists addon_name text;
alter table public.products add column if not exists addon_price numeric(12, 2)
  check (addon_price is null or addon_price >= 0);

-- Orders charge the add-on from the database price and refuse unavailable products.
create or replace function public.place_order(
  p_user_id uuid,
  p_items jsonb,
  p_shipping_address jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order_id uuid := gen_random_uuid();
  v_order_number text := 'LI-' || lpad(nextval('public.order_number_seq')::text, 6, '0');
  v_subtotal numeric(12, 2) := 0;
  v_item jsonb;
  v_product public.products%rowtype;
  v_quantity integer;
  v_line_total numeric(12, 2);
  v_unit_price numeric(12, 2);
  v_name text;
begin
  if p_user_id is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Invalid order payload';
  end if;
  if p_shipping_address is null or jsonb_typeof(p_shipping_address) <> 'object' then
    raise exception 'Shipping address is required';
  end if;

  insert into public.orders (id, order_number, user_id, shipping_address)
  values (v_order_id, v_order_number, p_user_id, p_shipping_address);

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_quantity := (v_item ->> 'quantity')::integer;
    if v_quantity < 1 or v_quantity > 100 then raise exception 'Quantity must be between 1 and 100'; end if;

    select * into v_product
    from public.products
    where id = (v_item ->> 'product_id')::uuid and is_active
    for update;

    if not found then raise exception 'Product is unavailable'; end if;
    if v_product.availability <> 'available' then raise exception '% is not available to order', v_product.name; end if;
    if v_product.price is null then raise exception 'Product price requires confirmation'; end if;
    if v_product.stock is not null and v_product.stock < v_quantity then raise exception 'Insufficient stock for %', v_product.name; end if;

    v_unit_price := v_product.price;
    v_name := v_product.name;
    if coalesce((v_item ->> 'with_addon')::boolean, false) then
      if v_product.addon_name is null or v_product.addon_price is null then
        raise exception 'The selected option is no longer available for %', v_product.name;
      end if;
      v_unit_price := v_unit_price + v_product.addon_price;
      v_name := v_name || ' + ' || v_product.addon_name;
    end if;

    v_line_total := v_unit_price * v_quantity;
    v_subtotal := v_subtotal + v_line_total;

    insert into public.order_items (order_id, product_id, product_name, product_image, quantity, unit_price, line_total, stock_reserved)
    values (v_order_id, v_product.id, v_name, v_product.image_url, v_quantity, v_unit_price, v_line_total, v_product.stock is not null);

    if v_product.stock is not null then
      update public.products set stock = stock - v_quantity where id = v_product.id;
    end if;
  end loop;

  update public.orders set subtotal = v_subtotal, total = v_subtotal where id = v_order_id;

  return jsonb_build_object(
    'id', v_order_id,
    'order_number', v_order_number,
    'status', 'pending',
    'payment_status', 'pending',
    'currency', 'INR',
    'subtotal', v_subtotal,
    'shipping_fee', 0,
    'total', v_subtotal
  );
end;
$$;

-- Cancelling returns stock for every line, including two lines of the same product.
create or replace function public.update_order_status(p_order_id uuid, p_status text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
begin
  if p_status not in ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled') then
    raise exception 'Invalid order status';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order not found'; end if;
  if v_order.status = 'cancelled' and p_status <> 'cancelled' then
    raise exception 'Cancelled orders cannot be reopened';
  end if;
  if v_order.status = 'delivered' and p_status <> 'delivered' then
    raise exception 'Delivered orders cannot be moved to another status';
  end if;
  if v_order.status = 'pending' and p_status not in ('pending', 'confirmed', 'cancelled') then
    raise exception 'Pending orders can only be confirmed or cancelled';
  end if;
  if v_order.status = 'confirmed' and p_status not in ('confirmed', 'processing', 'cancelled') then
    raise exception 'Confirmed orders can only be processed or cancelled';
  end if;
  if v_order.status = 'processing' and p_status not in ('processing', 'shipped', 'cancelled') then
    raise exception 'Processing orders can only be shipped or cancelled';
  end if;
  if v_order.status = 'shipped' and p_status not in ('shipped', 'delivered', 'cancelled') then
    raise exception 'Shipped orders can only be delivered or cancelled';
  end if;

  if v_order.status <> 'cancelled' and p_status = 'cancelled' then
    update public.products p
    set stock = p.stock + oi.quantity
    from (
      select product_id, sum(quantity) as quantity
      from public.order_items
      where order_id = p_order_id and stock_reserved
      group by product_id
    ) oi
    where oi.product_id = p.id;
  end if;

  update public.orders set status = p_status where id = p_order_id;
  return jsonb_build_object(
    'id', v_order.id,
    'order_number', v_order.order_number,
    'status', p_status,
    'payment_status', v_order.payment_status,
    'currency', v_order.currency,
    'total', v_order.total
  );
end;
$$;

notify pgrst, 'reload schema';
