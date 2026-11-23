import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Heart,
  ShoppingCart,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  X,
  ChevronRight,
  Star,
} from "lucide-react";
import axios from "axios";
import {
  cachedGet,
  peekCached,
  fetchWishlistIds,
  STATIC_TTL,
} from "../../utils/apiCache";
import SmartImage from "../Common/SmartImage";
import { toast } from "sonner";

import Navbar from "../Navbar/Navbar";
import Footer from "../Footer/Footer";

const Products = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const categorySlug = searchParams.get("category");
  const searchQuery = searchParams.get("search");

  // One request per listing view. Main categories include their
  // subcategories server-side (previously 1 request per subcategory).
  const productParams = useMemo(
    () => ({
      ...(categorySlug
        ? { category: categorySlug, includeSubcategories: "true" }
        : {}),
      ...(searchQuery ? { search: searchQuery } : {}),
    }),
    [categorySlug, searchQuery]
  );

  // What to show for a view before its request finishes: a previously
  // loaded copy of this exact view (fresh prices/stock are still fetched),
  // otherwise the loading skeleton.
  const initialViewState = () => {
    const cached = peekCached("/api/product", { params: productParams });
    const knownCategories = peekCached("/api/category")?.data?.categories;

    return {
      products: cached?.data?.products || [],
      loading: !cached,
      categoryName: categorySlug
        ? knownCategories?.find((category) => category.slug === categorySlug)
            ?.name || ""
        : "",
    };
  };

  const [products, setProducts] = useState(() => initialViewState().products);
  const [categoryName, setCategoryName] = useState(
    () => initialViewState().categoryName
  );

  const [loading, setLoading] = useState(() => initialViewState().loading);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  // When the category / search changes, reset the view during render
  // (React's recommended pattern instead of setState inside an effect).
  const [viewParams, setViewParams] = useState(productParams);

  if (viewParams !== productParams) {
    const next = initialViewState();
    setViewParams(productParams);
    setProducts(next.products);
    setCategoryName(next.categoryName);
    setLoading(next.loading);
    setError("");
  }

  const retryProducts = () => {
    setError("");
    setLoading(true);
    setReloadKey((key) => key + 1);
  };

  // =========================================================
  // WISHLIST STATES
  // =========================================================

  const [wishlistProducts, setWishlistProducts] = useState([]);
  const [wishlistLoadingId, setWishlistLoadingId] = useState(null);

  // Product ids already in the cart -> button shows "Added to cart".
  const [cartProductIds, setCartProductIds] = useState([]);
  const [cartLoadingId, setCartLoadingId] = useState(null);

  // =========================================================
  // FILTER STATES
  // =========================================================

  const [showFilter, setShowFilter] = useState(false);

  const [availability, setAvailability] = useState("all");

  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");

  const [availabilityOpen, setAvailabilityOpen] = useState(true);
  const [priceOpen, setPriceOpen] = useState(true);
  const [categoryOpen, setCategoryOpen] = useState(true);

  const navigate = useNavigate();

  // =========================================================
  // SORT
  // =========================================================

  const [sortBy, setSortBy] = useState("relevant");

  // =========================================================
  // FETCH PRODUCTS
  // =========================================================

  useEffect(() => {
    let active = true;

    // Whether something is already on screen for this view.
    const cached = peekCached("/api/product", {
      params: productParams,
    });

    const fetchProducts = async () => {
      // Products and the category name are independent -> fetched in
      // parallel. Categories come from the shared, cached request.
      const [productResult, categoryResult] = await Promise.allSettled([
        cachedGet("/api/product", { params: productParams }),
        categorySlug
          ? cachedGet("/api/category", { ttl: STATIC_TTL })
          : Promise.resolve(null),
      ]);

      if (!active) return;

      if (categorySlug) {
        const categories =
          categoryResult.status === "fulfilled"
            ? categoryResult.value?.data?.categories || []
            : [];

        const selectedCategory = categories.find(
          (category) => category.slug === categorySlug
        );

        setCategoryName(selectedCategory?.name || "");
      } else {
        setCategoryName("");
      }

      if (productResult.status === "fulfilled") {
        setProducts(productResult.value.data?.products || []);
        setLoading(false);
        return;
      }

      const err = productResult.reason;

      // Unknown / inactive category: show the normal empty state.
      if (err?.response?.status === 404) {
        setProducts([]);
        setLoading(false);
        return;
      }

      console.error("PRODUCT FETCH ERROR:", err);

      // Keep already displayed products if a refresh fails.
      if (!cached) {
        setProducts([]);
        setError(
          err?.response?.data?.message ||
            "Failed to fetch products"
        );
      }

      setLoading(false);
    };

    fetchProducts();

    return () => {
      active = false;
    };
  }, [productParams, categorySlug, reloadKey]);
       
    
  // =========================================================
  // FETCH CART (which products are already added)
  // =========================================================

  useEffect(() => {
    let active = true;

    const loadCartIds = async () => {
      const token = localStorage.getItem("token");

      if (!token) {
        if (active) setCartProductIds([]);
        return;
      }

      try {
        const response = await axios.get(
          `${import.meta.env.VITE_API_URL}/api/cart`,
          { headers: { Authorization: `Bearer ${token}` } }
        );

        const items = response.data?.cart?.items || [];
        const ids = items
          .map((item) => item.product?._id || item.product)
          .filter(Boolean)
          .map(String);

        if (active) setCartProductIds(ids);
      } catch (error) {
        console.error("CART FETCH ERROR:", error);
        if (active) setCartProductIds([]);
      }
    };

    loadCartIds();

    // Stay in sync when the cart changes elsewhere (navbar, cart page).
    window.addEventListener("cartUpdated", loadCartIds);

    return () => {
      active = false;
      window.removeEventListener("cartUpdated", loadCartIds);
    };
  }, []);

  // =========================================================
  // FETCH WISHLIST
  // =========================================================

  useEffect(() => {
    let active = true;

    fetchWishlistIds()
      .then((ids) => {
        if (active) setWishlistProducts(ids);
      })
      .catch((error) => {
        console.error("WISHLIST FETCH ERROR:", error);

        if (error.response?.status === 401) {
          localStorage.removeItem("token");
          localStorage.removeItem("user");
          if (active) setWishlistProducts([]);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  // =========================================================
  // HELPER FUNCTIONS
  // =========================================================

  const getActiveVariants = (product) => {
    if (!Array.isArray(product?.variants)) {
      return [];
    }

    return product.variants.filter(
      (variant) => variant?.isActive === true
    );
  };

  const getFinalPrice = (variant) => {
    if (!variant) {
      return 0;
    }

    const price = Number(variant.price) || 0;
    const discount =
      Number(variant.discountPercent) || 0;

    if (discount <= 0) {
      return price;
    }

    return price - (price * discount) / 100;
  };

  const getDisplayVariant = (product) => {
    const variants = getActiveVariants(product);

    if (variants.length === 0) {
      return null;
    }

    // First prefer variants which are in stock
    const inStockVariants = variants.filter(
      (variant) => Number(variant.stock) > 0
    );

    const variantsToUse =
      inStockVariants.length > 0
        ? inStockVariants
        : variants;

    // Show the cheapest variant
    return [...variantsToUse].sort(
      (a, b) =>
        getFinalPrice(a) - getFinalPrice(b)
    )[0];
  };

  const isProductInStock = (product) => {
    const variants = getActiveVariants(product);

    return variants.some(
      (variant) => Number(variant.stock) > 0
    );
  };

  const getTotalAvailableStock = (product) => {
    const variants = getActiveVariants(product);

    return variants.reduce(
      (total, variant) =>
        total + (Number(variant.stock) || 0),
      0
    );
  };

  // =========================================================
  // WISHLIST HELPERS
  // =========================================================

  const isInWishlist = (productId) => {
    return wishlistProducts.includes(productId);
  };

  // =========================================================
  // WISHLIST ADD / REMOVE
  // =========================================================

  const handleWishlist = async (product) => {
    const token = localStorage.getItem("token");

    if (!token) {
      toast.error(
        "Please login to add products to wishlist"
      );
      navigate("/login");
      return;
    }

    const productId = product._id;

    const alreadyInWishlist =
      wishlistProducts.includes(productId);

    try {
      setWishlistLoadingId(productId);

      let response;

      // =====================================================
      // REMOVE
      // =====================================================

      if (alreadyInWishlist) {
        response = await axios.delete(
          `${import.meta.env.VITE_API_URL}/api/wishlist/${productId}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        setWishlistProducts((prev) =>
          prev.filter((id) => id !== productId)
        );
      }

      // =====================================================
      // ADD
      // =====================================================

      else {
        response = await axios.post(
          `${import.meta.env.VITE_API_URL}/api/wishlist`,
          {
            productId: productId,
          },
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        setWishlistProducts((prev) => [
          ...prev,
          productId,
        ]);
      }

      // =====================================================
      // SONNER SUCCESS MESSAGE
      // =====================================================

      toast.success(
        response.data.message ||
          (alreadyInWishlist
            ? "Removed from wishlist"
            : "Added to wishlist")
      );
    } catch (error) {
      console.error(
        "WISHLIST ERROR:",
        error
      );

      if (error.response?.status === 401) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");

        setWishlistProducts([]);

        toast.error(
          error.response?.data?.message ||
            "Please login again"
        );

        navigate("/login");
        return;
      }

      toast.error(
        error.response?.data?.message ||
          "Failed to update wishlist"
      );
    } finally {
      setWishlistLoadingId(null);
    }
  };

  // =========================================================
  // AVAILABILITY COUNTS
  // =========================================================

  const availableCount = products.filter(
    (product) => isProductInStock(product)
  ).length;

  const unavailableCount = products.filter(
    (product) => !isProductInStock(product)
  ).length;

  // =========================================================
  // PRICE RANGE
  // =========================================================

  const priceRange = useMemo(() => {
    const prices = products
      .map((product) => {
        const variant = getDisplayVariant(product);

        return variant
          ? getFinalPrice(variant)
          : null;
      })
      .filter(
        (price) =>
          price !== null &&
          Number.isFinite(price)
      );

    if (prices.length === 0) {
      return {
        min: 0,
        max: 0,
      };
    }

    return {
      min: Math.min(...prices),
      max: Math.max(...prices),
    };
  }, [products]);

  // =========================================================
  // FILTER PRODUCTS
  // =========================================================

  const filteredProducts = useMemo(() => {
    let result = [...products];

    // Availability
    if (availability === "active") {
      result = result.filter((product) =>
        isProductInStock(product)
      );
    }

    if (availability === "inactive") {
      result = result.filter(
        (product) =>
          !isProductInStock(product)
      );
    }

    // Minimum price
    if (minPrice !== "") {
      result = result.filter((product) => {
        const variant = getDisplayVariant(product);

        if (!variant) {
          return false;
        }

        return (
          getFinalPrice(variant) >=
          Number(minPrice)
        );
      });
    }

    // Maximum price
    if (maxPrice !== "") {
      result = result.filter((product) => {
        const variant = getDisplayVariant(product);

        if (!variant) {
          return false;
        }

        return (
          getFinalPrice(variant) <=
          Number(maxPrice)
        );
      });
    }

    return result;
  }, [
    products,
    availability,
    minPrice,
    maxPrice,
  ]);

  // =========================================================
  // SORT PRODUCTS
  // =========================================================

  const sortedProducts = useMemo(() => {
    const result = [...filteredProducts];

    if (sortBy === "name-asc") {
      result.sort((a, b) =>
        (a.name || "").localeCompare(
          b.name || ""
        )
      );
    }

    if (sortBy === "name-desc") {
      result.sort((a, b) =>
        (b.name || "").localeCompare(
          a.name || ""
        )
      );
    }

    if (sortBy === "rating") {
      result.sort(
        (a, b) =>
          (Number(b.ratingAverage) || 0) -
          (Number(a.ratingAverage) || 0)
      );
    }

    if (sortBy === "price-low") {
      result.sort((a, b) => {
        const variantA =
          getDisplayVariant(a);

        const variantB =
          getDisplayVariant(b);

        return (
          getFinalPrice(variantA) -
          getFinalPrice(variantB)
        );
      });
    }

    if (sortBy === "price-high") {
      result.sort((a, b) => {
        const variantA =
          getDisplayVariant(a);

        const variantB =
          getDisplayVariant(b);

        return (
          getFinalPrice(variantB) -
          getFinalPrice(variantA)
        );
      });
    }

    if (sortBy === "newest") {
      result.sort(
        (a, b) =>
          new Date(b.createdAt) -
          new Date(a.createdAt)
      );
    }

    if (sortBy === "oldest") {
      result.sort(
        (a, b) =>
          new Date(a.createdAt) -
          new Date(b.createdAt)
      );
    }

    return result;
  }, [filteredProducts, sortBy]);

  // =========================================================
  // CLEAR FILTERS
  // =========================================================

  const clearFilters = () => {
    setAvailability("all");
    setMinPrice("");
    setMaxPrice("");
    setSortBy("relevant");

    // Category / search filters live in the URL, so clear them there too.
    if (searchParams.has("category") || searchParams.has("search")) {
      setSearchParams({}, { replace: true });
    }
  };

  // =========================================================
  // ADD TO CART
  // =========================================================

  const handleAddToCart = async (product) => {
    // Already in cart -> take the user there instead of adding again.
    if (cartProductIds.includes(String(product._id))) {
      navigate("/cart");
      return;
    }

    if (cartLoadingId) return;

    try {
      const token = localStorage.getItem("token");

      if (!token) {
        toast.error(
          "Please login to add products to cart"
        );
        navigate("/login");
        return;
      }

      const variant = getDisplayVariant(product);

      if (!variant) {
        toast.error(
          "This product is currently unavailable"
        );
        return;
      }

      if (Number(variant.stock) <= 0) {
        toast.error(
          "This product is out of stock"
        );
        return;
      }

      setCartLoadingId(product._id);

      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}/api/cart`,
        {
          productId: product._id,
          variantId: variant._id,
          quantity: 1,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      setCartProductIds((ids) => [...ids, String(product._id)]);

      //update cart count immediatly
      window.dispatchEvent(new Event("cartUpdated"))

      toast.success(response.data.message);
    } catch (error) {
      console.error(
        "ADD TO CART ERROR:",
        error
      );

      if (error.response?.status === 401) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");

        toast.error(
          error.response?.data?.message ||
            "Please login again"
        );

        navigate("/login");
        return;
      }

      toast.error(
        error.response?.data?.message ||
          "Failed to add product to cart"
      );
    } finally {
      setCartLoadingId(null);
    }
  };

  // Static page header (breadcrumb + title). Rendered immediately, also
  // while products load, so only the grid area waits for data.
  const collectionHeader = (
    <>
      {/* =====================================================
          COLLECTION HEADER
      ====================================================== */}

      <div className="border-b border-gray-100">
        <div className="mx-auto max-w-[1440px] px-4 py-7 sm:px-8 sm:py-8 lg:px-12">

          {/* BREADCRUMB */}

          <div className="mb-7 flex items-center justify-center gap-2 text-xs text-gray-400">

            <span>Home</span>

            <ChevronRight size={13} />

            <span>Products</span>

            {categoryName && !searchQuery && (
              <>
                <ChevronRight size={13} />

                <span className="text-gray-700">
                  {categoryName}
                </span>
              </>
            )}

            {searchQuery && (
              <>
              <ChevronRight size={13}/>
              <span className="text-gray-700">
                Search
              </span>
              </>
            )}

          </div>

          {/* TITLE */}

          <div className="text-center">

            <p className="mb-3 text-xs font-semibold uppercase tracking-[3px] text-[#72c500]">
              OSTIK COLLECTION
            </p>

            <h1 className="text-2xl font-semibold tracking-tight text-gray-900 sm:text-4xl lg:text-[42px]">
              {searchQuery ? 
              `Search result for "${searchQuery}"`
              : categoryName || "All Products"}
            </h1>

            <p className="mx-auto mt-4 max-w-[600px] text-sm leading-6 text-gray-500">
              Explore our collection of reliable and modern
              technology accessories designed for everyday use.
            </p>

          </div>

        </div>
      </div>
    </>
  );

  // =========================================================
  // LOADING
  // =========================================================

  if (loading) {
    // Skeleton in the shape of the real grid (instead of a blank spinner
    // page) so the layout is stable when products arrive.
    return (
      <>
        <Navbar />

        <section className="min-h-screen bg-[#F8F9F6]" aria-busy="true">
          {collectionHeader}

          {/* filter / sort bar placeholder (same height as the real bar) */}
          <div className="h-[63px] border-b border-gray-200 bg-white sm:h-[75px]" />

          <div className="mx-auto max-w-[1440px] px-4 py-7 sm:px-8 sm:py-8 lg:px-12">

            <div className="flex gap-8">
              <aside className="hidden w-[250px] shrink-0 lg:block">
                <div className="space-y-4">
                  {[1, 2, 3].map((item) => (
                    <div
                      key={item}
                      className="h-24 animate-pulse rounded-xl bg-gray-200"
                    />
                  ))}
                </div>
              </aside>

              <div className="grid flex-1 grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-3">
                {[1, 2, 3, 4, 5, 6].map((item) => (
                  <div
                    key={item}
                    className="overflow-hidden rounded-2xl bg-white p-3"
                  >
                    <div className="aspect-square animate-pulse rounded-xl bg-gray-200" />
                    <div className="mt-4 space-y-3">
                      <div className="h-4 w-3/4 animate-pulse rounded bg-gray-200" />
                      <div className="h-4 w-1/2 animate-pulse rounded bg-gray-200" />
                      <div className="h-5 w-1/3 animate-pulse rounded bg-gray-200" />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <span className="sr-only">Loading products...</span>
          </div>
        </section>

        <Footer />
      </>
    );
  }

  // =========================================================
  // ERROR
  // =========================================================

  if (error) {
    return (
      <>
        <Navbar />

        <section className="min-h-[70vh] bg-white">
          <div className="flex min-h-[500px] items-center justify-center px-5">
            <div className="text-center">
              <h2 className="text-lg font-semibold text-gray-900">
                Something went wrong
              </h2>

              <p className="mt-2 text-sm text-red-500">
                {error}
              </p>

              <button
                type="button"
                onClick={retryProducts}
                className="mt-5 rounded-full bg-black px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-gray-800"
              >
                Try again
              </button>
            </div>
          </div>
        </section>

        <Footer />
      </>
    );
  }

  return (
    <>
      <Navbar />

      <section className="min-h-screen bg-[#F8F9F6]">

        {collectionHeader}

        {/* =====================================================
            FILTER & SORT BAR
        ====================================================== */}

        <div className="sticky top-0 z-30 border-b border-gray-200 bg-white">

          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-3 sm:px-8 sm:py-4 lg:px-12">

            {/* LEFT */}

            <div className="flex min-w-0 items-center gap-3 sm:gap-4">

              {/* MOBILE FILTER */}

              <button
                type="button"
                onClick={() => setShowFilter(true)}
                className="
                  flex
                  items-center
                  gap-2
                  rounded-full
                  border
                  border-gray-200
                  px-3
                  py-2
                  text-xs
                  font-medium
                  text-gray-900
                  transition
                  hover:border-gray-400
                  lg:hidden
                  sm:px-4
                  sm:py-2
                  sm:text-sm
                "
              >
                <SlidersHorizontal size={17} />

                Filter & Sort
              </button>

              {/* DESKTOP FILTER */}

              <div className="hidden items-center gap-2 lg:flex">

                <SlidersHorizontal
                  size={17}
                  strokeWidth={1.8}
                />

                <span className="text-sm font-medium text-gray-900">
                  Filters
                </span>

              </div>

              <span className="hidden text-sm text-gray-400 sm:block">
                {sortedProducts.length} products
              </span>

            </div>

            {/* SORT */}

            <div className="flex items-center gap-2">

              <span className="hidden text-sm text-gray-500 sm:block">
                Sort by:
              </span>

              <div className="relative">

                <select
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(e.target.value)
                  }
                  className="
                    cursor-pointer
                    appearance-none
                    rounded-full
                    border
                    border-gray-200
                    bg-white
                    py-2.5
                    pl-3
                    pr-9
                    text-xs
                    font-medium
                    text-gray-900
                    outline-none
                    transition
                    hover:border-gray-400
                    focus:border-[#72c500]
                    sm:pl-4
                    sm:pr-10
                    sm:text-sm
                  "
                >

                  <option value="relevant">
                    Most relevant
                  </option>

                  <option value="rating">
                    Best rated
                  </option>

                  <option value="price-low">
                    Price, low to high
                  </option>

                  <option value="price-high">
                    Price, high to low
                  </option>

                  <option value="name-asc">
                    Alphabetically, A-Z
                  </option>

                  <option value="name-desc">
                    Alphabetically, Z-A
                  </option>

                  <option value="newest">
                    Date, new to old
                  </option>

                  <option value="oldest">
                    Date, old to new
                  </option>

                </select>

                <ChevronDown
                  size={15}
                  className="
                    pointer-events-none
                    absolute
                    right-4
                    top-1/2
                    -translate-y-1/2
                    text-gray-500
                  "
                />

              </div>

            </div>

          </div>
        </div>

        {/* =====================================================
            MAIN PRODUCT SECTION
        ====================================================== */}

        <div className="mx-auto max-w-[1440px] px-4 py-7 sm:px-8 sm:py-8 lg:px-12">

          <div className="flex items-start gap-8">

            {/* =================================================
                DESKTOP FILTER SIDEBAR
            ================================================== */}

            <aside className="hidden w-[250px] shrink-0 lg:block">

              <div className="sticky top-24">

                {/* FILTER HEADER */}

                <div className="flex items-center justify-between border-b border-gray-200 pb-5">

                  <div>
                    <h2 className="text-base font-semibold text-gray-900">
                      Filter
                    </h2>

                    <p className="mt-1 text-xs text-gray-400">
                      Refine your results
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={clearFilters}
                    className="
                      text-xs
                      font-medium
                      text-gray-500
                      underline
                      underline-offset-4
                      transition
                      hover:text-[#72c500]
                    "
                  >
                    Clear all
                  </button>

                </div>

                {/* ===============================
                    AVAILABILITY
                ================================= */}

                <div className="border-b border-gray-200 py-6">

                  <button
                    type="button"
                    onClick={() =>
                      setAvailabilityOpen(
                        !availabilityOpen
                      )
                    }
                    className="flex w-full items-center justify-between"
                  >

                    <span className="text-sm font-semibold text-gray-900">
                      Availability
                    </span>

                    {availabilityOpen ? (
                      <ChevronUp
                        size={17}
                        className="text-gray-500"
                      />
                    ) : (
                      <ChevronDown
                        size={17}
                        className="text-gray-500"
                      />
                    )}

                  </button>

                  {availabilityOpen && (
                    <div className="mt-5 space-y-4">

                      {/* ALL */}

                      <label className="flex cursor-pointer items-center justify-between">

                        <div className="flex items-center gap-3">

                          <input
                            type="radio"
                            name="availability"
                            value="all"
                            checked={
                              availability === "all"
                            }
                            onChange={(e) =>
                              setAvailability(
                                e.target.value
                              )
                            }
                            className="h-4 w-4 accent-[#72c500]"
                          />

                          <span className="text-sm text-gray-600">
                            All products
                          </span>

                        </div>

                        <span className="text-xs text-gray-400">
                          {products.length}
                        </span>

                      </label>

                      {/* IN STOCK */}

                      <label className="flex cursor-pointer items-center justify-between">

                        <div className="flex items-center gap-3">

                          <input
                            type="radio"
                            name="availability"
                            value="active"
                            checked={
                              availability === "active"
                            }
                            onChange={(e) =>
                              setAvailability(
                                e.target.value
                              )
                            }
                            className="h-4 w-4 accent-[#72c500]"
                          />

                          <span className="text-sm text-gray-600">
                            In stock
                          </span>

                        </div>

                        <span className="text-xs text-gray-400">
                          {availableCount}
                        </span>

                      </label>

                      {/* OUT OF STOCK */}

                      <label className="flex cursor-pointer items-center justify-between">

                        <div className="flex items-center gap-3">

                          <input
                            type="radio"
                            name="availability"
                            value="inactive"
                            checked={
                              availability === "inactive"
                            }
                            onChange={(e) =>
                              setAvailability(
                                e.target.value
                              )
                            }
                            className="h-4 w-4 accent-[#72c500]"
                          />

                          <span className="text-sm text-gray-600">
                            Out of stock
                          </span>

                        </div>

                        <span className="text-xs text-gray-400">
                          {unavailableCount}
                        </span>

                      </label>

                    </div>
                  )}

                </div>

                {/* ===============================
                    PRICE
                ================================= */}

                <div className="border-b border-gray-200 py-6">

                  <button
                    type="button"
                    onClick={() =>
                      setPriceOpen(!priceOpen)
                    }
                    className="flex w-full items-center justify-between"
                  >

                    <span className="text-sm font-semibold text-gray-900">
                      Price
                    </span>

                    {priceOpen ? (
                      <ChevronUp
                        size={17}
                        className="text-gray-500"
                      />
                    ) : (
                      <ChevronDown
                        size={17}
                        className="text-gray-500"
                      />
                    )}

                  </button>

                  {priceOpen && (
                    <div className="mt-5">

                      <div className="flex items-center gap-2">

                        {/* MIN */}

                        <div className="flex flex-1 items-center rounded-md border border-gray-200 px-3">

                          <span className="text-xs text-gray-400">
                            ₹
                          </span>

                          <input
                            type="number"
                            value={minPrice}
                            onChange={(e) =>
                              setMinPrice(
                                e.target.value
                              )
                            }
                            placeholder="Min"
                            className="
                              w-full
                              bg-transparent
                              px-2
                              py-2.5
                              text-sm
                              outline-none
                              placeholder:text-gray-400
                            "
                          />

                        </div>

                        <span className="text-gray-300">
                          —
                        </span>

                        {/* MAX */}

                        <div className="flex flex-1 items-center rounded-md border border-gray-200 px-3">

                          <span className="text-xs text-gray-400">
                            ₹
                          </span>

                          <input
                            type="number"
                            value={maxPrice}
                            onChange={(e) =>
                              setMaxPrice(
                                e.target.value
                              )
                            }
                            placeholder="Max"
                            className="
                              w-full
                              bg-transparent
                              px-2
                              py-2.5
                              text-sm
                              outline-none
                              placeholder:text-gray-400
                            "
                          />

                        </div>

                      </div>

                      <p className="mt-3 text-xs leading-5 text-gray-400">
                        Available price range: ₹
                        {priceRange.min.toLocaleString(
                          "en-IN"
                        )}
                        {" - "}₹
                        {priceRange.max.toLocaleString(
                          "en-IN"
                        )}
                      </p>

                    </div>
                  )}

                </div>

                {/* ===============================
                    CATEGORY
                ================================= */}

                <div className="border-b border-gray-200 py-6">

                  <button
                    type="button"
                    onClick={() =>
                      setCategoryOpen(
                        !categoryOpen
                      )
                    }
                    className="flex w-full items-center justify-between"
                  >

                    <span className="text-sm font-semibold text-gray-900">
                      Category
                    </span>

                    {categoryOpen ? (
                      <ChevronUp
                        size={17}
                        className="text-gray-500"
                      />
                    ) : (
                      <ChevronDown
                        size={17}
                        className="text-gray-500"
                      />
                    )}

                  </button>

                  {categoryOpen && (
                    <div className="mt-5">

                      <div className="flex items-center gap-3">

                        <span className="h-2 w-2 rounded-full bg-[#72c500]" />

                        <span className="text-sm text-gray-600">
                          {categoryName ||
                            "All categories"}
                        </span>

                      </div>

                    </div>
                  )}

                </div>

              </div>
            </aside>

            {/* =================================================
                PRODUCT AREA
            ================================================== */}

            <div className="min-w-0 flex-1">

              {/* NO PRODUCTS */}

              {sortedProducts.length === 0 && (
                <div className="flex min-h-[450px] items-center justify-center">

                  <div className="text-center">

                    <h2 className="text-xl font-semibold text-gray-900">
                      No products found
                    </h2>

                    <p className="mt-2 text-sm text-gray-500">
                      Try changing your filters.
                    </p>

                    <button
                      type="button"
                      onClick={clearFilters}
                      className="
                        mt-5
                        text-sm
                        font-medium
                        text-[#72c500]
                        underline
                        underline-offset-4
                      "
                    >
                      Clear filters
                    </button>

                  </div>

                </div>
              )}

              {/* PRODUCT GRID */}

              {sortedProducts.length > 0 && (
                <div
                  className="
                    grid
                    grid-cols-2
                    gap-3
                    sm:gap-5
                    xl:grid-cols-3
                  "
                >

                  {sortedProducts.map(
                    (product) => {

                      const variant =
                        getDisplayVariant(
                          product
                        );

                      const inStock =
                        isProductInStock(
                          product
                        );

                      const finalPrice =
                        getFinalPrice(
                          variant
                        );

                      const originalPrice =
                        Number(
                          variant?.price
                        ) || 0;

                      const discount =
                        Number(
                          variant?.discountPercent
                        ) || 0;

                      const totalStock =
                        getTotalAvailableStock(
                          product
                        );

                      const productInWishlist =
                        isInWishlist(
                          product._id
                        );

                      const wishlistIsLoading =
                        wishlistLoadingId ===
                        product._id;

                      return (
                        <div
                          key={product._id}
                          className="group"
                        >

                          {/* ===============================
                              IMAGE
                          ================================= */}

                          <div
                            className="
                              relative
                              aspect-square
                              overflow-hidden
                              rounded-xl
                              bg-[#f7f7f7]
                            "
                          >

                            {product.images?.length > 0 ? (
                              <SmartImage
                                src={product.images[0]}
                                maxWidth={360}
                                sizes="(min-width: 1280px) 360px, (min-width: 1024px) 40vw, 50vw"
                                alt={product.name}
                                className="
                                  h-full
                                  w-full
                                  object-contain
                                  transition
                                  duration-500
                                  ease-out
                                  group-hover:scale-[1.04]
                                  cursor-pointer
                                "
                                onClick={() =>
                                  navigate(
                                    `/product/${product._id}`
                                  )
                                }
                              />
                            ) : (
                              <div
                                className="
                                  flex
                                  h-full
                                  items-center
                                  justify-center
                                  text-sm
                                  text-gray-400
                                "
                              >
                                No Image
                              </div>
                            )}

                            {/* NEW */}

                            {product.isNewArrival && (
                              <span
                                className="
                                  absolute
                                  left-2
                                  top-2
                                  px-2
                                  py-1
                                  text-[9px]
                                  font-semibold
                                  sm:left-4
                                  sm:top-4
                                  sm:px-3
                                  sm:py-1.5
                                  sm:text-[10px]
                                "
                              >
                                New arrival
                              </span>
                            )}

                            {/* DISCOUNT */}

                            {discount > 0 && (
                              <span
                                className="
                                  absolute
                                  left-2
                                  bottom-2
                                  rounded-full
                                  bg-red-500
                                  px-2
                                  py-1
                                  text-[9px]
                                  font-semibold
                                  text-white
                                  sm:left-4
                                  sm:bottom-4
                                  sm:px-3
                                  sm:py-1.5
                                  sm:text-[10px]
                                "
                              >
                                -{discount}%
                              </span>
                            )}

                            {/* =================================================
                                WISHLIST BUTTON
                            ================================================= */}

                            <button
                              type="button"
                              onClick={() =>
                                handleWishlist(product)
                              }
                              disabled={
                                wishlistIsLoading
                              }
                              className={`
                                absolute
                                right-2
                                top-2
                                flex
                                h-8
                                w-8
                                items-center
                                justify-center
                                rounded-full
                                shadow-sm
                                transition
                                duration-200
                                sm:right-4
                                sm:top-4
                                sm:h-10
                                sm:w-10
                                ${
                                  productInWishlist
                                    ? "bg-[#72c500] text-white"
                                    : "bg-white text-gray-800 hover:bg-[#72c500] hover:text-white"
                                }
                                ${
                                  wishlistIsLoading
                                    ? "cursor-not-allowed opacity-60"
                                    : "cursor-pointer"
                                }
                              `}
                              aria-label={
                                productInWishlist
                                  ? "Remove from wishlist"
                                  : "Add to wishlist"
                              }
                            >

                              <Heart
                                size={16}
                                strokeWidth={1.8}
                                fill={
                                  productInWishlist
                                    ? "currentColor"
                                    : "none"
                                }
                              />

                            </button>

                          </div>

                          {/* ===============================
                              DETAILS
                          ================================= */}

                          <div className="pt-3 sm:pt-4">

                            {/* CATEGORY */}

                            {product.category?.name && (
                              <p
                                className="
                                  mb-1
                                  text-[10px]
                                  font-semibold
                                  uppercase
                                  tracking-[1.5px]
                                  text-gray-400
                                "
                              >
                                {product.category.name}
                              </p>
                            )}

                            {/* NAME */}

                            <h2
                              className="
                                line-clamp-2
                                min-h-[42px]
                                text-sm
                                font-semibold
                                leading-5
                                text-gray-900
                                transition
                                group-hover:text-[#72c500]
                                cursor-pointer
                                sm:min-h-[48px]
                                sm:text-[16px]
                                sm:leading-6
                              "
                              onClick={() =>
                                navigate(
                                  `/product/${product._id}`
                                )
                              }
                            >
                              {product.name}
                            </h2>

                            {/* RATING */}

                            <div className="mt-2 flex items-center gap-2">

                              <div className="flex items-center gap-0.5">

                                {[1, 2, 3, 4, 5].map(
                                  (star) => {

                                    const rating =
                                      Math.round(
                                        Number(
                                          product.ratingAverage
                                        ) || 0
                                      );

                                    return (
                                      <Star
                                        key={star}
                                        size={13}
                                        fill={
                                          star <=
                                          rating
                                            ? "#f5b301"
                                            : "none"
                                        }
                                        className={
                                          star <=
                                          rating
                                            ? "text-[#f5b301]"
                                            : "text-gray-300"
                                        }
                                      />
                                    );
                                  }
                                )}

                              </div>

                              <span className="text-xs text-gray-400">
                                (
                                {product.ratingCount ||
                                  0}
                                )
                              </span>

                            </div>

                            {/* PRICE */}

                            <div className="mt-2 flex flex-wrap items-center gap-2 sm:mt-3">

                              {variant ? (
                                <>
                                  <span className="text-sm font-bold text-gray-900 sm:text-lg">
                                    ₹
                                    {Math.round(
                                      finalPrice
                                    ).toLocaleString(
                                      "en-IN"
                                    )}
                                  </span>

                                  {discount > 0 && (
                                    <span
                                      className="
                                        text-[11px]
                                        text-gray-400
                                        line-through
                                        sm:text-sm
                                      "
                                    >
                                      ₹
                                      {Math.round(
                                        originalPrice
                                      ).toLocaleString(
                                        "en-IN"
                                      )}
                                    </span>
                                  )}
                                </>
                              ) : (
                                <span className="hidden text-sm text-gray-400 sm:block">
                                  Price unavailable
                                </span>
                              )}

                            </div>

                            {/* VARIANT */}

                            {variant?.name && (
                              <p className="mt-2 text-xs text-gray-500">
                                Variant:{" "}
                                <span className="font-medium text-gray-700">
                                  {variant.name}
                                </span>
                              </p>
                            )}

                            {/* SKU */}

                            {variant?.sku && (
                              <p className="mt-1 text-xs text-gray-400">
                                SKU: {variant.sku}
                              </p>
                            )}

                            {/* STOCK */}

                            <div className="mt-2">

                              {inStock ? (
                                <p className="text-xs font-medium text-green-600">
                                  In stock ·{" "}
                                  {totalStock} available
                                </p>
                              ) : (
                                <p className="text-xs font-medium text-red-500">
                                  Out of stock
                                </p>
                              )}

                            </div>

                            {/* ADD TO CART */}

                            {(() => {
                              const inCart = cartProductIds.includes(String(product._id));
                              const adding = cartLoadingId === product._id;
                              const canBuy = inStock && variant;
                              return (
                            <button
                              type="button"
                              onClick={() =>
                                handleAddToCart(
                                  product
                                )
                              }
                              disabled={
                                adding ||
                                (!inCart && !canBuy)
                              }
                              className={`
                                mt-3
                                flex
                                w-full
                                items-center
                                justify-center
                                gap-1.5
                                rounded-full
                                px-3
                                py-2.5
                                text-xs
                                font-semibold
                                transition
                                cursor-pointer
                                duration-300
                                sm:mt-4
                                sm:gap-2
                                sm:px-4
                                sm:text-sm
                                ${
                                  inCart
                                    ? "border border-[#00c800] bg-white text-[#00a800] hover:bg-[#f0fff0]"
                                    : canBuy
                                    ? "bg-[#00ff03] text-black hover:bg-[#00c800] hover:text-white"
                                    : "cursor-not-allowed bg-gray-200 text-gray-400"
                                }
                              `}
                            >

                              <ShoppingCart size={15} />

                              {inCart
                                ? "Added to cart"
                                : adding
                                ? "Adding..."
                                : canBuy
                                ? "Add to cart"
                                : "Out of stock"}

                            </button>
                              );
                            })()}

                          </div>

                        </div>
                      );
                    }
                  )}

                </div>
              )}

            </div>

          </div>
        </div>

        {/* =====================================================
            MOBILE FILTER DRAWER
        ====================================================== */}

        {showFilter && (
          <div className="fixed inset-0 z-[300] lg:hidden">

            {/* BACKDROP */}

            <div
              className="
                absolute
                inset-0
                bg-black/40
              "
              onClick={() =>
                setShowFilter(false)
              }
            />

            {/* DRAWER */}

            <div
              className="
                absolute
                right-0
                top-0
                h-full
                w-[88%]
                max-w-[380px]
                overflow-y-auto
                bg-white
                shadow-2xl
              "
            >

              {/* HEADER */}

              <div
                className="
                  sticky
                  top-0
                  z-10
                  flex
                  items-center
                  justify-between
                  border-b
                  border-gray-200
                  bg-white
                  px-5
                  py-5
                "
              >

                <div>

                  <h2 className="text-lg font-semibold text-gray-900">
                    Filter & Sort
                  </h2>

                  <p className="mt-1 text-xs text-gray-400">
                    {sortedProducts.length} products
                  </p>

                </div>

                <button
                  type="button"
                  onClick={() =>
                    setShowFilter(false)
                  }
                  className="
                    flex
                    h-9
                    w-9
                    items-center
                    justify-center
                    rounded-full
                    bg-gray-100
                    text-gray-700
                  "
                >
                  <X size={19} />
                </button>

              </div>

              {/* SORT */}

              <div
                className="
                  border-b
                  border-gray-200
                  px-5
                  py-6
                "
              >

                <p className="mb-5 text-sm font-semibold text-gray-900">
                  Sort by
                </p>

                <div className="space-y-4">

                  {[
                    ["relevant", "Most relevant"],
                    ["rating", "Best rated"],
                    ["price-low", "Price, low to high"],
                    ["price-high", "Price, high to low"],
                    ["name-asc", "Alphabetically, A-Z"],
                    ["name-desc", "Alphabetically, Z-A"],
                    ["newest", "Date, new to old"],
                    ["oldest", "Date, old to new"],
                  ].map(
                    ([value, label]) => (
                      <label
                        key={value}
                        className="
                          flex
                          cursor-pointer
                          items-center
                          gap-3
                        "
                      >

                        <input
                          type="radio"
                          name="mobile-sort"
                          value={value}
                          checked={
                            sortBy === value
                          }
                          onChange={(e) =>
                            setSortBy(
                              e.target.value
                            )
                          }
                          className="
                            h-4
                            w-4
                            accent-[#72c500]
                          "
                        />

                        <span className="text-sm text-gray-600">
                          {label}
                        </span>

                      </label>
                    )
                  )}

                </div>

              </div>

              {/* AVAILABILITY */}

              <div
                className="
                  border-b
                  border-gray-200
                  px-5
                  py-6
                "
              >

                <p className="mb-5 text-sm font-semibold text-gray-900">
                  Availability
                </p>

                <div className="space-y-4">

                  {[
                    [
                      "all",
                      "All products",
                      products.length,
                    ],
                    [
                      "active",
                      "In stock",
                      availableCount,
                    ],
                    [
                      "inactive",
                      "Out of stock",
                      unavailableCount,
                    ],
                  ].map(
                    ([value, label, count]) => (
                      <label
                        key={value}
                        className="
                          flex
                          cursor-pointer
                          items-center
                          justify-between
                        "
                      >

                        <div className="flex items-center gap-3">

                          <input
                            type="radio"
                            name="mobile-availability"
                            value={value}
                            checked={
                              availability ===
                              value
                            }
                            onChange={(e) =>
                              setAvailability(
                                e.target.value
                              )
                            }
                            className="
                              h-4
                              w-4
                              accent-[#72c500]
                            "
                          />

                          <span className="text-sm text-gray-600">
                            {label}
                          </span>

                        </div>

                        <span className="text-xs text-gray-400">
                          {count}
                        </span>

                      </label>
                    )
                  )}

                </div>

              </div>

              {/* PRICE */}

              <div className="px-5 py-6">

                <p className="mb-5 text-sm font-semibold text-gray-900">
                  Price
                </p>

                <div className="flex items-center gap-2">

                  <input
                    type="number"
                    value={minPrice}
                    onChange={(e) =>
                      setMinPrice(
                        e.target.value
                      )
                    }
                    placeholder="Min"
                    className="
                      w-full
                      rounded-md
                      border
                      border-gray-200
                      px-3
                      py-3
                      text-sm
                      outline-none
                      focus:border-[#72c500]
                    "
                  />

                  <span className="text-gray-300">
                    —
                  </span>

                  <input
                    type="number"
                    value={maxPrice}
                    onChange={(e) =>
                      setMaxPrice(
                        e.target.value
                      )
                    }
                    placeholder="Max"
                    className="
                      w-full
                      rounded-md
                      border
                      border-gray-200
                      px-3
                      py-3
                      text-sm
                      outline-none
                      focus:border-[#72c500]
                    "
                  />

                </div>

                <p className="mt-3 text-xs leading-5 text-gray-400">
                  Available price range: ₹
                  {priceRange.min.toLocaleString(
                    "en-IN"
                  )}
                  {" - "}₹
                  {priceRange.max.toLocaleString(
                    "en-IN"
                  )}
                </p>

              </div>

              {/* MOBILE ACTIONS */}

              <div
                className="
                  sticky
                  bottom-0
                  border-t
                  border-gray-200
                  bg-white
                  p-5
                "
              >

                <div className="flex gap-3">

                  <button
                    type="button"
                    onClick={clearFilters}
                    className="
                      flex-1
                      rounded-full
                      border
                      border-gray-300
                      px-4
                      py-3
                      text-sm
                      font-semibold
                      text-gray-800
                    "
                  >
                    Clear
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setShowFilter(false)
                    }
                    className="
                      flex-1
                      rounded-full
                      bg-[#00ff03]
                      px-4
                      py-3
                      text-sm
                      font-semibold
                      text-black
                      transition
                      hover:bg-[#00c800]
                      hover:text-white
                    "
                  >
                    Show{" "}
                    {sortedProducts.length} results
                  </button>

                </div>

              </div>

            </div>

          </div>
        )}

      </section>

      <Footer />
    </>
  );
};

export default Products;