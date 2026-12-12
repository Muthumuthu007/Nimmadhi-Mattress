import { useProducts } from '../contexts/ProductContext';

export default function ProductCode({ productId, code }: { productId?: string; code?: string }) {
  const { productCodes } = useProducts();
  const resolved = code || (productId ? productCodes.get(productId) : undefined);
  return resolved ? <small title="Product code" className="ms-1 whitespace-nowrap font-mono font-semibold">({resolved})</small> : null;
}
