export interface ServiceItem {
  name: string;
  price: number;
}

export interface CartItem extends ServiceItem {
  cartId: string;
}

export interface ClientRecord {
  id: string; // Firebase ID
  date: string;
  name: string;
  phone: string;
  address: string;
  items: string;
  total: number;
  payment: string;
  paymentStatus?: string;
  amountPaid?: number;
}
