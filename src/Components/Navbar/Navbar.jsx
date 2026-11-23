import { useState, useEffect, useRef } from "react";
import {
  Menu,
  X,
  ChevronDown,
  ChevronRight,
  Globe,
  Heart,
  UserRound,
  ShoppingCart,
  Search,
  MessageCircle,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { cachedGet, peekCached, STATIC_TTL } from "../../utils/apiCache";
import SmartImage from "../Common/SmartImage";

const Navbar = () => {
  const navigate = useNavigate();

  // =========================================================
  // BASIC STATES
  // =========================================================

  const [menuOpen, setMenuOpen] = useState(false);
  const [showLinks, setShowLinks] = useState(true);

  const [mobileHeaderVisible, setMobileHeaderVisible]= useState(true);

  // Desktop Products dropdown
  const [productsOpen, setProductsOpen] = useState(false);

  // Mobile Products dropdown
  const [mobileProductsOpen, setMobileProductsOpen] = useState(false);

  // Currently expanded category
  const [expandedCategory, setExpandedCategory] = useState(null);

  // Categories from backend
  const [categories, setCategories] = useState(
    () => peekCached("/api/category")?.data?.categories || []
  );

  // =========================================================
  // SEARCH STATES
  // =========================================================

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  // =========================================================
  // CART COUNT
  // =========================================================

  const [cartCount, setCartCount] = useState(0);

  // Reference for desktop Products menu
  const productsMenuRef = useRef(null);

  // =========================================================
  // SCROLL REFS
  // =========================================================

  const lastScrollYRef = useRef(0);
  const showLinksRef = useRef(true);
  const scrollRafRef = useRef(null);
  const scrollLockUntilRef = useRef(0);
  const lastMobileScrollYRef = useRef(0);

  // =========================================================
  // PROTECTED NAVIGATION
  // =========================================================

  const handleProtectedNavigation = (path) => {
    const token = localStorage.getItem("token");

    if (!token) {
      navigate("/login");
      return;
    }

    navigate(path);
  };

  // =========================================================
  // FETCH CATEGORIES
  // =========================================================

  // Shared, briefly cached request: the navbar is mounted on every page, so
  // categories were previously re-downloaded on each navigation.
  useEffect(() => {
    let active = true;

    cachedGet("/api/category", { ttl: STATIC_TTL })
      .then((response) => {
        if (active) setCategories(response.data.categories || []);
      })
      .catch((error) => {
        console.log("Error fetching categories:", error);
      });

    return () => {
      active = false;
    };
  }, []);

  // =========================================================
  // MAIN CATEGORIES
  // =========================================================

  const mainCategories = categories.filter(
    (category) => !category.parentCategory
  );

  // =========================================================
  // GET SUBCATEGORIES
  // =========================================================

  const getSubCategories = (parentId) => {
    return categories.filter((category) => {
      if (!category.parentCategory) {
        return false;
      }

      const parentIdValue =
        typeof category.parentCategory === "object"
          ? category.parentCategory._id
          : category.parentCategory;

      return parentIdValue === parentId;
    });
  };

  // =========================================================
  // SEARCH
  // =========================================================

  // Debounced: one request after the user pauses typing instead of one per
  // keystroke, and any older in-flight search is cancelled so a slow
  // response can never overwrite newer results.
  const searchTimerRef = useRef(null);
  const searchAbortRef = useRef(null);

  useEffect(() => {
    return () => {
      clearTimeout(searchTimerRef.current);
      searchAbortRef.current?.abort();
    };
  }, []);

  const handleSearchChange = (value) => {
    setSearchQuery(value);

    const trimmedValue = value.trim();

    clearTimeout(searchTimerRef.current);
    searchAbortRef.current?.abort();

    if (!trimmedValue) {
      setSearchResults([]);
      setSearchOpen(false);
      setSearchLoading(false);
      return;
    }

    setSearchLoading(true);
    setSearchOpen(true);

    searchTimerRef.current = setTimeout(async () => {
      const controller = new AbortController();
      searchAbortRef.current = controller;

      try {
        const response = await axios.get(
          `${import.meta.env.VITE_API_URL}/api/product`,
          {
            params: {
              search: trimmedValue,
              // the dropdown shows at most 6 suggestions
              limit: 6,
            },
            signal: controller.signal,
            timeout: 15000,
          }
        );

        setSearchResults(response.data.products || []);
        setSearchLoading(false);
      } catch (error) {
        if (axios.isCancel(error)) return;

        console.log("Search error:", error);
        setSearchResults([]);
        setSearchLoading(false);
      }
    }, 250);
  };

  // =========================================================
  // SEARCH SUBMIT
  // =========================================================

  const handleSearchSubmit = () => {
    const trimmedValue = searchQuery.trim();

    if (!trimmedValue) {
      return;
    }

    setSearchOpen(false);

    navigate(
      `/products?search=${encodeURIComponent(trimmedValue)}`
    );
  };

  // =========================================================
  // SEARCH RESULT CLICK
  // =========================================================

  const handleSearchResultClick = (product) => {
    setSearchOpen(false);

    setSearchQuery(product.name);

    navigate(
      `/products?search=${encodeURIComponent(product.name)}`
    );
  };

  // =========================================================
  // CATEGORY CLICK
  // =========================================================

  const handleCategoryClick = (category) => {
    setProductsOpen(false);
    setMobileProductsOpen(false);
    setMenuOpen(false);
    setExpandedCategory(null);

    navigate(`/products?category=${category.slug}`);
  };

  // =========================================================
  // MAIN CATEGORY CLICK
  // =========================================================

  const handleMainCategoryClick = (category) => {
    setProductsOpen(false);
    setMobileProductsOpen(false);
    setMenuOpen(false);
    setExpandedCategory(null);

    navigate(`/products?category=${category.slug}`);
  };

  // =========================================================
  // CATEGORY EXPAND / COLLAPSE
  // =========================================================

  const handleCategoryExpand = (categoryId) => {
    setExpandedCategory((previous) =>
      previous === categoryId ? null : categoryId
    );
  };

  // =========================================================
  // OPEN PRODUCTS MENU
  // =========================================================

  const handleProductsToggle = () => {
    setProductsOpen((previous) => {
      const nextState = !previous;

      if (!nextState) {
        setExpandedCategory(null);
      }

      return nextState;
    });
  };

  // =========================================================
  // MOBILE PRODUCTS TOGGLE
  // =========================================================

  const handleMobileProductsToggle = () => {
    setMobileProductsOpen((previous) => {
      const nextState = !previous;

      if (!nextState) {
        setExpandedCategory(null);
      }

      return nextState;
    });
  };

  // =========================================================
  // CLICK OUTSIDE DESKTOP PRODUCTS MENU
  // =========================================================

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        productsMenuRef.current &&
        !productsMenuRef.current.contains(event.target)
      ) {
        setProductsOpen(false);
        setExpandedCategory(null);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener(
        "mousedown",
        handleClickOutside
      );
    };
  }, []);

  // =========================================================
  // CART COUNT
  // =========================================================

  const fetchCartCount = async () => {
    const token = localStorage.getItem("token");

    // User not logged in
    if (!token) {
      setCartCount(0);
      return;
    }

    try {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/api/cart`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const items = response.data.cart?.items || [];

      // Total quantity of all cart items
      const totalQuantity = items.reduce(
        (total, item) => total + Number(item.quantity || 0),
        0
      );

      setCartCount(totalQuantity);
    } catch (error) {
      console.log("Error fetching cart count:", error);

      if (error.response?.status === 401) {
        setCartCount(0);
      }
    }
  };

  // =========================================================
  // CART COUNT INITIAL LOAD + LIVE UPDATE
  // =========================================================

  useEffect(() => {
    // Fetch when Navbar loads
    fetchCartCount();

    // Listen for Add To Cart updates
    const handleCartUpdated = () => {
      fetchCartCount();
    };

    window.addEventListener(
      "cartUpdated",
      handleCartUpdated
    );

    return () => {
      window.removeEventListener(
        "cartUpdated",
        handleCartUpdated
      );
    };
  }, []);

  // =========================================================
  // CLICK OUTSIDE SEARCH
  // =========================================================

  useEffect(() => {
    const handleSearchOutside = (event) => {
      const searchContainers =
        document.querySelectorAll("[data-search-container]");

      let clickedInside = false;

      searchContainers.forEach((container) => {
        if (container.contains(event.target)) {
          clickedInside = true;
        }
      });

      if (!clickedInside) {
        setSearchOpen(false);
      }
    };

    document.addEventListener("mousedown", handleSearchOutside);

    return () => {
      document.removeEventListener(
        "mousedown",
        handleSearchOutside
      );
    };
  }, []);

  // =========================================================
  // DESKTOP NAVBAR SCROLL BEHAVIOR
  // =========================================================
  useEffect(() => {
    const HIDE_LINKS_AT = 140;
    const SHOW_LINKS_AT = 40;
    const ANIMATION_LOCK_MS = 650;

    lastScrollYRef.current = window.scrollY;
    showLinksRef.current = true;

    const updateNavbar = () => {
      scrollRafRef.current = null;

      const currentScrollY = window.scrollY;
      const previousScrollY = lastScrollYRef.current;
      const now = performance.now();

      // Ignore scroll events caused by the navbar changing its own height.
      // This prevents the sticky header from feeding back into the scroll
      // position and repeatedly showing/hiding itself.
      if (now < scrollLockUntilRef.current) {
        lastScrollYRef.current = currentScrollY;
        return;
      }

      const scrollingDown = currentScrollY > previousScrollY + 1;
      const scrollingUp = currentScrollY < previousScrollY - 1;

      if (
        showLinksRef.current &&
        scrollingDown &&
        currentScrollY >= HIDE_LINKS_AT
      ) {
        showLinksRef.current = false;
        scrollLockUntilRef.current = now + ANIMATION_LOCK_MS;
        setShowLinks(false);

        setProductsOpen(false);
        setExpandedCategory(null);
        setSearchOpen(false);
      } else if (
        !showLinksRef.current &&
        scrollingUp &&
        currentScrollY <= SHOW_LINKS_AT
      ) {
        showLinksRef.current = true;
        scrollLockUntilRef.current = now + ANIMATION_LOCK_MS;
        setShowLinks(true);
      }

      lastScrollYRef.current = currentScrollY;
    };

    const handleScroll = () => {
      if (scrollRafRef.current !== null) return;

      scrollRafRef.current = requestAnimationFrame(updateNavbar);
    };

    window.addEventListener("scroll", handleScroll, {
      passive: true,
    });

    return () => {
      window.removeEventListener("scroll", handleScroll);

      if (scrollRafRef.current !== null) {
        cancelAnimationFrame(scrollRafRef.current);
        scrollRafRef.current = null;
      }
    };
  }, []);
  // =========================================================
  // CLOSE MOBILE MENU WHEN DESKTOP PRODUCTS OPENS
  // =========================================================

  useEffect(() => {
    if (productsOpen) {
      setMobileProductsOpen(false);
    }
  }, [productsOpen]);

  // =========================================================
  // CLOSE PRODUCTS WHEN MOBILE MENU CLOSES
  // =========================================================

  useEffect(() => {
    if (!menuOpen) {
      setMobileProductsOpen(false);
      setExpandedCategory(null);
    }
  }, [menuOpen]);

  
useEffect(() => {
  const handleMobileScroll = () => {
    // Desktop behavior should remain unchanged.
    if (window.innerWidth >= 1280) return;

    // Keep the header visible while the menu is open.
    if (menuOpen) {
      setMobileHeaderVisible(true);
      return;
    }

    const currentY = window.scrollY;
    const previousY = lastMobileScrollYRef.current;

    if (currentY < 10 || currentY < previousY - 2) {
      // At the top or scrolling up
      setMobileHeaderVisible(true);
    } else if (currentY > previousY + 2 && currentY > 80) {
      // Scrolling down
      setMobileHeaderVisible(false);
    }

    lastMobileScrollYRef.current = currentY;
  };

  lastMobileScrollYRef.current = window.scrollY;

  window.addEventListener("scroll", handleMobileScroll, {
    passive: true,
  });

  return () => {
    window.removeEventListener("scroll", handleMobileScroll);
  };
}, [menuOpen]);

  return (
    <>
    <header
      className={`
        fixed
        top-0
        xl:sticky
        xl:top-0
        z-[100]
        w-full
        bg-[#000000]
        border-b
        border-gray-200
        font-['Helvetica',_Arial,_sans-serif]
        transition-[transform, opacity]
        duration-500
        ease-in-out
        will-change-transform
        ${mobileHeaderVisible ? "translate-y-0 opacity-100" :
          "-translate-y-4 opacity-0 pointer-events-none"
        }
        xl:translate-y-0
        xl:oppacity-100
        xl:pointer-events-auto
      `}
    >

      {/* =====================================================
          DESKTOP
      ====================================================== */}

      <div className="hidden xl:block">

        {/* TOP SECTION */}

        <div className="h-[110px] px-8 flex items-center">

          {/* SEARCH */}

          <div className="flex-1 min-w-0">

            <div
              data-search-container
              className="
                relative
                w-full
                max-w-[675px]
              "
            >

              <div
                className="
                  h-[54px]
                  w-full
                  flex
                  items-center
                  border
                  border-gray-200
                  rounded-full
                  overflow-hidden
                  bg-white
                "
              >

                <input
                  type="text"
                  value={searchQuery}
                  onChange={(event) =>
                    handleSearchChange(event.target.value)
                  }
                  onFocus={() => {
                    if (searchQuery.trim()) {
                      setSearchOpen(true);
                    }
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      handleSearchSubmit();
                    }
                  }}
                  placeholder="Search products..."
                  className="
                    flex-1
                    min-w-0
                    h-full
                    px-6
                    outline-none
                    text-[17px]
                    text-gray-700
                    placeholder:text-gray-400
                  "
                />

                <button
                  type="button"
                  onClick={handleSearchSubmit}
                  className="
                    w-[58px]
                    h-full
                    shrink-0
                    flex
                    items-center
                    justify-center
                    bg-[#00ff03]
                    text-gray-500
                  "
                  aria-label="Search"
                >
                  <Search size={20} />
                </button>

              </div>

              {/* SEARCH RESULTS */}

              {searchOpen && searchQuery.trim() && (
                <div
                  className="
                    absolute
                    top-[62px]
                    left-0
                    w-full
                    rounded-2xl
                    border
                    border-gray-200
                    bg-white
                    shadow-2xl
                    z-[300]
                    overflow-hidden
                  "
                >

                  {searchLoading ? (

                    <div className="px-5 py-5 text-sm text-gray-500">
                      Searching...
                    </div>

                  ) : searchResults.length > 0 ? (

                    <div className="max-h-[380px] overflow-y-auto">

                      {searchResults.slice(0, 6).map((product) => (

                        <button
                          key={product._id}
                          type="button"
                          onClick={() =>
                            handleSearchResultClick(product)
                          }
                          className="
                            w-full
                            flex
                            items-center
                            gap-4
                            px-5
                            py-3
                            text-left
                            hover:bg-gray-50
                            transition-colors
                          "
                        >

                          <SmartImage
                            src={product.images?.[0]}
                            maxWidth={52}
                            alt={product.name}
                            className="
                              w-[52px]
                              h-[52px]
                              rounded-xl
                              object-cover
                              border
                              border-gray-100
                              shrink-0
                            "
                          />

                          <div className="min-w-0 flex-1">

                            <p
                              className="
                                text-sm
                                font-semibold
                                text-gray-900
                                truncate
                              "
                            >
                              {product.name}
                            </p>

                            <p
                              className="
                                text-xs
                                text-gray-500
                                mt-1
                              "
                            >
                              {product.category?.name || "Product"}
                            </p>

                          </div>

                          <ChevronRight
                            size={18}
                            className="shrink-0 text-gray-400"
                          />

                        </button>

                      ))}

                      <button
                        type="button"
                        onClick={handleSearchSubmit}
                        className="
                          w-full
                          border-t
                          border-gray-100
                          px-5
                          py-4
                          text-sm
                          font-semibold
                          text-gray-700
                          hover:bg-gray-50
                          hover:text-black
                          text-left
                        "
                      >
                        View all results for "{searchQuery}"
                      </button>

                    </div>

                  ) : (

                    <div className="px-5 py-5 text-sm text-gray-500">
                      No products found for "{searchQuery}"
                    </div>

                  )}

                </div>
              )}

            </div>

          </div>

          {/* LOGO */}

          <div
            className="
              shrink-0
              px-10
              flex
              items-center
              justify-center
            "
          >

            <img
              src="/OstikLogo/OSTIK_PNG.png" width={600} height={424}
              alt="OSTIK"
              className="
                w-[130px]
                sm:w-[140px]
                h-auto
                object-contain
                drop-shadow-[0_8px_8px_rgba(0,0,0,0.18)]
              "
            />

          </div>

          {/* RIGHT ACTIONS */}

          <div className="flex-1 min-w-0 flex justify-end">

            <div className="flex items-center gap-6">

              {/* COUNTRY */}

              <button
                type="button"
                className="
                  flex
                  items-center
                  gap-2
                  text-[16px]
                  font-semibold
                  text-white
                "
              >

                <Globe
                  size={20}
                  className="text-white"
                />

                <span className="text-white">
                  India · ₹INR
                </span>

                <ChevronDown
                  size={16}
                  className="text-white"
                />

              </button>

              {/* WISHLIST */}

              <button
                type="button"
                onClick={() =>
                  handleProtectedNavigation("/wishlist")
                }
                className="
                  text-white
                  hover:text-[#00ff03]
                  transition
                  duration-300
                "
                aria-label="Wishlist"
              >

                <Heart
                  size={25}
                  strokeWidth={1.8}
                  className="text-white"
                />

              </button>

              {/* PROFILE */}

              <button
                type="button"
                onClick={() => navigate("/profile")}
                className="
                  text-white
                  hover:text-[#00ff03]
                  transition
                  duration-300
                "
                aria-label="Profile"
              >

                <UserRound
                  size={24}
                  strokeWidth={1.8}
                  className="text-white"
                />

              </button>

              {/* CART */}

              <button
                type="button"
                onClick={() =>
                  handleProtectedNavigation("/cart")
                }
                className="
                  relative
                  text-white
                  hover:text-[#00ff03]
                  transition
                  duration-300
                "
                aria-label="Cart"
              >

                <ShoppingCart
                  size={25}
                  strokeWidth={1.8}
                  className="text-white"
                />

                <span
                  className="
                    absolute
                    -top-3
                    -right-3
                    w-[21px]
                    h-[21px]
                    rounded-full
                    bg-[#00ff03]
                    text-red-600
                    text-[11px]
                    font-bold
                    flex
                    items-center
                    justify-center
                  "
                >
                  {cartCount}
                </span>

              </button>

            </div>

          </div>

        </div>

        {/* BOTTOM NAVIGATION */}

        <div
          className={`
            relative

            overflow-visible
            border-t
            border-gray-200
            bg-white
            transition-[height,opacity]
            duration-500
            ease-[cubic-bezier(0.4,0,0.2,1)]
            ${
              showLinks
                ? "h-[86px] opacity-100"
                : "h-0 opacity-0 pointer-events-none"
            }
          `}
        >

          <div
            className="
              h-[86px]
              px-8
              flex
              items-center
              justify-between
            "
          >

            <nav className="flex items-center gap-14">

              <a
                href="/"
                className="
                  text-[17px]
                  font-bold
                  text-gray-600
                  hover:text-[#00e603]
                  transition-colors
                  duration-300
                "
              >
                Home
              </a>

              {/* PRODUCTS */}

              <div
                ref={productsMenuRef}
                className="
                  relative
                  h-full
                  flex
                  items-center
                "
              >

                <button
                  type="button"
                  onClick={handleProductsToggle}
                  className="
                    flex
                    items-center
                    gap-2
                    text-[18px]
                    font-bold
                    text-gray-600
                    hover:text-[#00e603]
                    transition-colors
                    duration-300
                  "
                >

                  <span>Products</span>

                  <ChevronDown
                    size={17}
                    className={`
                      transition-transform
                      duration-300
                      ${
                        productsOpen
                          ? "rotate-180"
                          : ""
                      }
                    `}
                  />

                </button>

                {productsOpen && (

                  <div
                    className="
                      absolute
                      top-[86px]
                      left-0
                      w-[550px]
                      max-h-[calc(100vh-250px)]
                      overflow-y-auto
                      rounded-b-2xl
                      border
                      border-gray-200
                      bg-white
                      shadow-2xl
                      z-[200]
                      p-8
                    "
                  >

                    <div className="mb-6">

                      <button
                        type="button"
                        onClick={() => {
                          setProductsOpen(false);
                          setExpandedCategory(null);
                          navigate("/products");
                        }}
                        className="
                          text-[20px]
                          font-bold
                          text-gray-900
                          hover:text-[#00e603]
                          transition-colors
                        "
                      >
                        All Products
                      </button>

                    </div>

                    {mainCategories.length > 0 ? (

                      <div className="grid grid-cols-2 gap-x-10">

                        {mainCategories.map((category) => {

                          const subCategories =
                            getSubCategories(category._id);

                          const isExpanded =
                            expandedCategory === category._id;

                          return (
                            <div
                              key={category._id}
                              className="border-b border-gray-100"
                            >

                              <div className="w-full flex items-center">

                                <button
                                  type="button"
                                  onClick={() =>
                                    handleMainCategoryClick(category)
                                  }
                                  className="
                                    flex-1
                                    py-4
                                    text-left
                                    text-[16px]
                                    font-bold
                                    text-gray-800
                                    hover:text-[#00e603]
                                    transition-colors
                                  "
                                >
                                  {category.name}
                                </button>

                                {subCategories.length > 0 && (

                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleCategoryExpand(
                                        category._id
                                      )
                                    }
                                    className="
                                      p-2
                                      text-gray-600
                                      hover:text-[#00e603]
                                      transition-colors
                                    "
                                    aria-label={`Show ${category.name} subcategories`}
                                  >

                                    <ChevronRight
                                      size={18}
                                      className={`
                                        transition-transform
                                        duration-300
                                        ${
                                          isExpanded
                                            ? "rotate-90"
                                            : ""
                                        }
                                      `}
                                    />

                                  </button>

                                )}

                              </div>

                              {isExpanded &&
                                subCategories.length > 0 && (

                                  <div
                                    className="
                                      pb-4
                                      pl-4
                                      flex
                                      flex-col
                                      gap-3
                                      border-l-2
                                      border-gray-100
                                    "
                                  >

                                    {subCategories.map(
                                      (subCategory) => (

                                        <button
                                          key={subCategory._id}
                                          type="button"
                                          onClick={() =>
                                            handleCategoryClick(
                                              subCategory
                                            )
                                          }
                                          className="
                                            text-left
                                            text-[14px]
                                            text-gray-500
                                            hover:text-[#00e603]
                                            transition-colors
                                            duration-200
                                          "
                                        >
                                          {subCategory.name}
                                        </button>

                                      )
                                    )}

                                  </div>

                                )}

                            </div>
                          );
                        })}

                      </div>

                    ) : (

                      <p className="text-sm text-gray-500">
                        No categories available
                      </p>

                    )}

                  </div>

                )}

              </div>

              {/* OTHER LINKS */}

              {/* <a
                href="/chargers"
                className="
                  text-[18px]
                  font-bold
                  text-gray-600
                  hover:text-[#00e603]
                  transition-colors
                  duration-300
                "
              >
                In Car
              </a> */}

              

              <a
                href="/bundles"
                className="
                  text-[18px]
                  font-bold
                  text-gray-600
                  hover:text-[#00e603]
                  transition-colors
                  duration-300
                "
                onClick={()=>{ navigate("/bundles")}}
              >
                Bundles
              </a>

              <a
                href="/about"
                className="
                  text-[18px]
                  font-bold
                  text-gray-600
                  hover:text-[#00e603]
                  transition-colors
                  duration-300
                "
                onClick={() => navigate("/about")}
              >
                About Us
              </a>

              <a
                href="/contact"
                className="
                  text-[18px]
                  font-bold
                  text-gray-600
                  hover:text-[#00e603]
                  transition-colors
                  duration-300
                "
                onClick={() => navigate("/contact")}
              >
                Contact
              </a>

              <a
                href="/offers"
                className="
                  text-[18px]
                  font-bold
                  text-gray-600
                  hover:text-[#00e603]
                  transition-colors
                  duration-300
                "
                onClick={()=>{ navigate("/offers")}}
              >
                Offers
              </a>

            </nav>

            <div
              className="
                flex
                items-center
                gap-8
                pl-8
                border-l
                border-gray-300
              "
            >

              <a
                href="/orders"
                className="
                  text-[15px]
                  text-gray-500
                  hover:text-[#00e603]
                  transition-colors
                  duration-300
                "
              >
                Orders
              </a>


              <a
                href="https://wa.me/918590497358"
                target="_blank"
                rel="noopener noreferrer"
                className="
                  flex
                  items-center
                  gap-2
                  px-5
                  py-2.5
                  rounded-full
                  bg-[#22c96b]
                  text-white
                  text-[16px]
                  font-semibold
                  hover:opacity-90
                  transition-opacity
                  duration-300
                "
              >

                <MessageCircle
                  size={18}
                  fill="white"
                />

                <span>WhatsApp</span>

              </a>

            </div>

          </div>

        </div>

      </div>

      {/* =====================================================
          TABLET + MOBILE
      ====================================================== */}

      <div className="xl:hidden">

        {/* MOBILE TOP */}

        <div
          className="
          relative
            h-[78px]
            px-4
            flex
            items-center
            justify-between
          "
        >

          <button
            type="button"
            onClick={() =>
              setMenuOpen((previous) => !previous)
            }
            className="p-2 text-white"
            aria-label="Menu"
          >

            {menuOpen ? (
              <X
                size={27}
                className="text-white"
              />
            ) : (
              <Menu
                size={27}
                className="text-white"
              />
            )}

          </button>

          <a
            href="/"
            className="absolute 
            left-1/2
            -translate-x-1/2
            flex
            items-center"
          >

            <img
              src="/OstikLogo/OSTIK_PNG.png" width={600} height={424}
              alt="OSTIK"
              className="
                w-[110px]
                h-auto
                object-contain
                drop-shadow-[0_8px_8px_rgba(0,0,0,0.18)]
              "
            />

          </a>

          <div className="flex items-center gap-4">

            <button
              type="button"
              className="
                hidden
                lg:flex
                items-center
                gap-1
                text-sm
                font-semibold
                text-white
              "
            >

              <Globe
                size={18}
                className="text-white"
              />

              <span className="text-white">
                India · ₹INR
              </span>

              <ChevronDown
                size={14}
                className="text-white"
              />

            </button>

            <button
              type="button"
              onClick={() => navigate("/wishlist")}
              className="text-white"
              aria-label="Wishlist"
            >

              <Heart
                size={24}
                strokeWidth={1.8}
                className="text-white"
              />

            </button>


            <button
              type="button"
              onClick={() =>
                handleProtectedNavigation("/cart")
              }
              className="
                relative
                text-white
              "
              aria-label="Cart"
            >

              <ShoppingCart
                size={24}
                strokeWidth={1.8}
                className="text-white"
              />

              <span
                className="
                  absolute
                  -top-3
                  -right-3
                  w-[20px]
                  h-[20px]
                  rounded-full
                  bg-[#00ff03]
                  text-red-600
                  text-[10px]
                  font-bold
                  flex
                  items-center
                  justify-center
                "
              >
                {cartCount}
              </span>

            </button>

          </div>

        </div>

        {/* MOBILE SEARCH */}

        <div className="px-4 pb-3 flex justify-center">

          <div
            data-search-container
            className="
              relative
              w-full
              max-w-[300px]
              sm:max-w-[380px]
            "
          >

            <div
              className="
                h-[40px]
                w-full  
                flex
                items-center
                border
                border-gray-200
                rounded-full
                overflow-hidden
                bg-white
              "
            >

              <input
                type="text"
                value={searchQuery}
                onChange={(event) =>
                  handleSearchChange(event.target.value)
                }
                onFocus={() => {
                  if (searchQuery.trim()) {
                    setSearchOpen(true);
                  }
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    handleSearchSubmit();
                  }
                }}
                placeholder="Search products..."
                className="
                  flex-1
                  min-w-0
                  h-full
                  px-4
                  outline-none
                  text-[15px]
                  placeholder:text-gray-400
                "
              />

              <button
                type="button"
                onClick={handleSearchSubmit}
                className="
                  h-full
                  w-[48px]
                  shrink-0
                  flex
                  items-center
                  justify-center
                  bg-[#00ff03]
                  text-gray-500
                "
                aria-label="Search"
              >

                <Search size={21} />

              </button>

            </div>

            {searchOpen && searchQuery.trim() && (
              <div
                className="
                  absolute
                  top-[66px]
                  left-0
                  w-full
                  rounded-2xl
                  border
                  border-gray-200
                  bg-white
                  shadow-2xl
                  z-[300]
                  overflow-hidden
                "
              >

                {searchLoading ? (

                  <div className="px-5 py-5 text-sm text-gray-500">
                    Searching...
                  </div>

                ) : searchResults.length > 0 ? (

                  <div className="max-h-[380px] overflow-y-auto">

                    {searchResults.slice(0, 6).map((product) => (

                      <button
                        key={product._id}
                        type="button"
                        onClick={() =>
                          handleSearchResultClick(product)
                        }
                        className="
                          w-full
                          flex
                          items-center
                          gap-4
                          px-5
                          py-3
                          text-left
                          hover:bg-gray-50
                          transition-colors
                        "
                      >

                        <SmartImage
                          src={product.images?.[0]}
                          maxWidth={52}
                          alt={product.name}
                          className="
                            w-[52px]
                            h-[52px]
                            rounded-xl
                            object-cover
                            border
                            border-gray-100
                            shrink-0
                          "
                        />

                        <div className="min-w-0 flex-1">

                          <p
                            className="
                              text-sm
                              font-semibold
                              text-gray-900
                              truncate
                            "
                          >
                            {product.name}
                          </p>

                          <p
                            className="
                              text-xs
                              text-gray-500
                              mt-1
                            "
                          >
                            {product.category?.name || "Product"}
                          </p>

                        </div>

                        <ChevronRight
                          size={18}
                          className="shrink-0 text-gray-400"
                        />

                      </button>

                    ))}

                    <button
                      type="button"
                      onClick={handleSearchSubmit}
                      className="
                        w-full
                        border-t
                        border-gray-100
                        px-5
                        py-4
                        text-sm
                        font-semibold
                        text-gray-700
                        hover:bg-gray-50
                        hover:text-black
                        text-left
                      "
                    >
                      View all results for "{searchQuery}"
                    </button>

                  </div>

                ) : (

                  <div className="px-5 py-5 text-sm text-gray-500">
                    No products found for "{searchQuery}"
                  </div>

                )}

              </div>
            )}

          </div>

        </div>

        {/* MOBILE MENU */}

        {menuOpen && (

          <div
            className="
              border-t
              border-gray-200
              px-5
              py-5
              bg-white
            "
          >

            <nav className="flex flex-col gap-5">

              {/* MOBILE PRODUCTS */}
              <button type="button"
              onClick={()=>{
                setMenuOpen(false)
                navigate("/register")
              }}
              className="flex
              item-center
              gap-3
              text-left
              text-lg
              font-semibold
              text-gray-600
              hover:text-[#00e603]
              transition-colors"
              >
                <UserRound size={20}/>
                <span>Register</span>
              </button>

              <a
                href="/"
                className="
                  text-lg
                  font-semibold
                  text-gray-600
                  hover:text-[#00e603]
                  transition-colors
                "
              >
                Home
              </a>

              {/* MOBILE PRODUCTS */}

              <div>

                <button
                  type="button"
                  onClick={handleMobileProductsToggle}
                  className="
                    flex
                    w-full
                    items-center
                    justify-between
                    text-left
                    text-lg
                    font-semibold
                    text-gray-600
                    hover:text-[#00e603]
                    transition-colors
                  "
                >

                  <span>Products</span>

                  <ChevronDown
                    size={20}
                    className={`
                      transition-transform
                      duration-300
                      ${
                        mobileProductsOpen
                          ? "rotate-180"
                          : ""
                      }
                    `}
                  />

                </button>

                {mobileProductsOpen && (

                  <div
                    className="
                      mt-4
                      rounded-xl
                      bg-gray-50
                      p-4
                    "
                  >

                    {mainCategories.length > 0 ? (

                      <div className="flex flex-col">

                        {mainCategories.map((category) => {

                          const subCategories =
                            getSubCategories(category._id);

                          const isExpanded =
                            expandedCategory === category._id;

                          return (

                            <div
                              key={category._id}
                              className="
                                border-b
                                border-gray-200
                                last:border-b-0
                              "
                            >

                              <div className="w-full flex items-center">

                                <button
                                  type="button"
                                  onClick={() =>
                                    handleMainCategoryClick(
                                      category
                                    )
                                  }
                                  className="
                                    flex-1
                                    py-4
                                    text-left
                                    text-base
                                    font-bold
                                    text-gray-700
                                    hover:text-[#00e603]
                                    transition-colors
                                  "
                                >
                                  {category.name}
                                </button>

                                {subCategories.length > 0 && (

                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleCategoryExpand(
                                        category._id
                                      )
                                    }
                                    className="
                                      p-2
                                      text-gray-600
                                      hover:text-[#00e603]
                                      transition-colors
                                    "
                                    aria-label={`Show ${category.name} subcategories`}
                                  >

                                    <ChevronRight
                                      size={18}
                                      className={`
                                        transition-transform
                                        duration-300
                                        ${
                                          isExpanded
                                            ? "rotate-90"
                                            : ""
                                        }
                                      `}
                                    />

                                  </button>

                                )}

                              </div>

                              {isExpanded &&
                                subCategories.length > 0 && (

                                  <div
                                    className="
                                      pb-4
                                      pl-4
                                      flex
                                      flex-col
                                      gap-3
                                      border-l-2
                                      border-gray-200
                                    "
                                  >

                                    {subCategories.map(
                                      (subCategory) => (

                                        <button
                                          key={subCategory._id}
                                          type="button"
                                          onClick={() =>
                                            handleCategoryClick(
                                              subCategory
                                            )
                                          }
                                          className="
                                            text-left
                                            text-sm
                                            text-gray-500
                                            hover:text-[#00e603]
                                            transition-colors
                                          "
                                        >
                                          {subCategory.name}
                                        </button>

                                      )
                                    )}

                                  </div>

                                )}

                            </div>

                          );
                        })}

                      </div>

                    ) : (

                      <p className="text-sm text-gray-500">
                        No categories available
                      </p>

                    )}

                  </div>

                )}

              </div>

              <a
                href="/in-car"
                className="
                  text-lg
                  font-semibold
                  text-gray-600
                  hover:text-[#00e603]
                  transition-colors
                "
              >
                In Car
              </a>

              <a
                href="/power-banks"
                className="
                  text-lg
                  font-semibold
                  text-gray-600
                  hover:text-[#00e603]
                  transition-colors
                "
              >
                Power Banks
              </a>

              <a
                href="/bundles"
                className="
                  text-lg
                  font-semibold
                  text-gray-600
                  hover:text-[#00e603]
                  transition-colors
                "
                onClick={()=>{ navigate("/bundles")}}
              >
                Bundles
              </a>

              <a
                href="/about"
                className="
                  text-lg
                  font-semibold
                  text-gray-600
                  hover:text-[#00e603]
                  transition-colors
                "
                onClick={()=> navigate("/about")}
              >
                About Us
              </a>

              <a
                href="/contact"
                className="
                  text-lg
                  font-semibold
                  text-gray-600
                  hover:text-[#00e603]
                  transition-colors
                "
                onClick={()=> navigate("/contact")}
              >
                Contact
              </a>

              <a
                href="/offers"
                className="
                  text-lg
                  font-semibold
                  text-gray-600
                  hover:text-[#00e603]
                  transition-colors
                "
                onClick={()=>{ navigate("/offers")}}
              >
                Offers
              </a>

              <hr />

              <a
                href="/orders"
                className="
                  text-lg
                  text-gray-500
                  hover:text-[#00e603]
                  transition-colors
                "
                onClick={()=>{ navigate("/orders")}}
              >
                Orders
              </a>

              <a
                href="/profile"
                className="
                  text-lg
                  text-gray-500
                  hover:text-[#00e603]
                  transition-colors
                "
              >
                Profile
              </a>

              <a
                href="https://wa.me/918590497358"
                target="_blank"
                rel="noopener noreferrer"
                className="
                  w-fit
                  flex
                  items-center
                  gap-2
                  px-5
                  py-2.5
                  rounded-full
                  bg-[#22c96b]
                  text-white
                  font-semibold
                "
              >

                <MessageCircle
                  size={18}
                  fill="white"
                />

                <span>WhatsApp</span>

              </a>

            </nav>

          </div>

        )}

      </div>

    </header>
    <div className="h-[140px] xl:hidden" aria-hidden="true"></div>
    </>
  );
};

export default Navbar;
