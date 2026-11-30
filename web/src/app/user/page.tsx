import { CustomerAccount } from "@/components/customer-account";

export const metadata = { title: "My account | LOG Industries", robots: { index: false } };

export default function UserPage() {
  return <CustomerAccount />;
}
