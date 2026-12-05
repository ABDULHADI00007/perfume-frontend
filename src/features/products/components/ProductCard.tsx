"use client";

import React, { useState } from "react";
import { Product, ProductVariant } from "../types";
import { InteractiveTravelCard } from "@/components/ui/InteractiveTravelCard";
import { useWishlist } from "@/features/wishlist/hooks/useWishlist";
import { useCart } from "@/features/cart/hooks/useCart";

export interface ProductCardProps {
  product: Product;
  onQuickAdd?: (product: Product, variant: ProductVariant) => void;
  onWishlistToggle?: (product: Product) => void;
  isWishlisted?: boolean;
  priority?: boolean;
  className?: string;
  titleClassName?: string;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onQuickAdd,
  onWishlistToggle,
  isWishlisted: propIsWishlisted,
  priority = false,
  className = "",
  titleClassName,
}) => {
  const [added, setAdded] = useState(false);
  const { hasItem, toggleItem } = useWishlist();
  const { addItem } = useCart();

  const isWishlisted =
    propIsWishlisted !== undefined ? propIsWishlisted : hasItem(product.id) || hasItem(product.slug);

  const selectedVariant: ProductVariant | undefined =
    product.variants && product.variants.length > 0
      ? product.variants[0]
      : undefined;

  const currentPrice = selectedVariant ? selectedVariant.price : (product.price || 3000);
  const comparePrice =
    selectedVariant?.compareAtPrice && selectedVariant.compareAtPrice > currentPrice
      ? selectedVariant.compareAtPrice
      : product.compareAtPrice && product.compareAtPrice > currentPrice
      ? product.compareAtPrice
      : undefined;
  const originalPrice = comparePrice;

  const discountPercentage =
    originalPrice && originalPrice > currentPrice
      ? Math.round(((originalPrice - currentPrice) / originalPrice) * 100)
      : 0;

  const discountBadge = discountPercentage > 0 ? `${discountPercentage}% off` : undefined;
  const rawImage = product.images?.[0];
  const primaryImage =
    typeof rawImage === "string"
      ? rawImage
      : (rawImage as { url?: string } | undefined)?.url || "/images/perfumes/vivid-desire-still-life.webp";

  const handleAddToCart = () => {
    const variant = selectedVariant || {
      id: "v-default",
      size: "50ml",
      price: currentPrice,
      stock: 10,
      sku: product.slug || product.id,
    };

    if (onQuickAdd) {
      onQuickAdd(product, variant);
    } else {
      addItem({
        id: `${product.id}-${variant.id}`,
        productId: product.id,
        variantId: variant.id,
        title: product.title,
        size: variant.size,
        price: variant.price,
        quantity: 1,
        image: primaryImage,
        sku: variant.sku,
      });
    }
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  };

  const badgeText = product.isBestSeller
    ? "Best Seller"
    : product.isNewArrival
      ? "New"
      : "Signature";

  const stockText = `${selectedVariant?.stock || 9} left`;

  const isLuxuryFramed = [
    "whispers-bloom",
    "pulse",
    "dusk",
    "vivid-desire",
    "noble-ocean",
    "infinite-boss",
    "eternal-blaze",
    "secret-garden",
    "suroor",
    "gentle-man",
    "elite-fusion",
    "crown-legacy",
    "sultans-veil",
    "velvet-orchid",
    "blue-horizon",
  ].includes(product.slug);

  return (
    <article className={`flex justify-center w-full ${className}`}>
      <InteractiveTravelCard
        title={product.title}
        titleClassName={titleClassName}
        subtitle={selectedVariant?.size || "50ml"}
        stockBadge={stockText}
        overview={product.shortDescription || product.description || ""}
        rating={product.rating || 5}
        ratingCount={product.ratingCount || 124}
        imageUrl={primaryImage}
        priority={priority}
        price={currentPrice}
        originalPrice={originalPrice}
        currency="Rs."
        badge={badgeText}
        discountBadge={discountBadge}
        href={`/perfumes/${product.slug}`}
        actionText="Add to cart"
        onActionClick={handleAddToCart}
        isAdded={added}
        isWishlisted={isWishlisted}
        onWishlistToggle={() => {
          if (onWishlistToggle) {
            onWishlistToggle(product);
          } else {
            toggleItem({
              id: product.id,
              title: product.title,
              slug: product.slug,
              price: currentPrice,
              originalPrice: originalPrice,
              size: selectedVariant?.size || "50ml",
              image: primaryImage,
              description: product.shortDescription || product.description,
            });
          }
        }}
        imageClassName={
          isLuxuryFramed
            ? "!h-[110%] !object-cover !object-top !-translate-y-3 min-[380px]:!-translate-y-4 sm:!-translate-y-6 lg:!-translate-y-8"
            : "!h-[114%] !object-cover !object-top !-translate-y-3 min-[380px]:!-translate-y-4 sm:!-translate-y-6 lg:!-translate-y-8"
        }
      />
    </article>
  );
};
