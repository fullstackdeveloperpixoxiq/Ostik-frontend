import { useState } from "react";
import {
  ArrowUp,
  Mail,
  MapPin,
  Phone,
} from "lucide-react";
import {
  FaFacebookF,
  FaInstagram,
  FaYoutube,
  FaTwitter,
} from "react-icons/fa";
import axios from "axios";
import { toast } from "sonner";

const Footer = () => {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  // ================= NEWSLETTER =================

  const handleSubscribe = async () => {
    if (!email.trim()) {
      toast.error("Please enter your email address");
      return;
    }

    try {
      setLoading(true);

      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}/api/newsletter/subscribe`,
        {
          email: email.trim(),
        }
      );

      // Show backend success message
      toast.success(response.data.message);

      // Clear input
      setEmail("");
    } catch (error) {
      console.error("Newsletter subscription error:", error);

      // Show backend error message
      toast.error(
        error.response?.data?.message ||
          "Something went wrong. Please try again"
      );
    } finally {
      setLoading(false);
    }
  };

  // Subscribe when pressing Enter
  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      handleSubscribe();
    }
  };

  return (
    <footer className="bg-[#F3F7EF] text-gray-800">

      {/* ================= NEWSLETTER ================= */}

      <section className="border-y border-gray-200 bg-[#f7faf3]">

        <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-8 sm:gap-6 sm:px-8 sm:py-10 lg:flex-row lg:items-center lg:justify-between lg:px-10">

          {/* Newsletter text */}

          <div>

            <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-[#00CC02]">
              Stay Connected
            </p>

            <h2 className="text-xl font-bold text-[#171a1a] sm:text-3xl">
              Get the latest from OSTIK
            </h2>

            <p className="mt-2 max-w-xl text-sm leading-6 text-gray-500">
              Sign up for exclusive offers, new product launches and
              technology updates.
            </p>

          </div>


          {/* Newsletter input */}

          <div className="flex w-full max-w-md">

            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Enter your email"
              className="min-w-0 flex-1 rounded-l-lg border border-gray-300 bg-white px-4 py-3 text-sm outline-none transition focus:border-[#00e603]"
            />

            <button
              type="button"
              onClick={handleSubscribe}
              disabled={loading}
              className="rounded-r-lg bg-[#00ff03] px-5 py-3 text-sm font-semibold text-[#000000] transition hover:bg-[#00cc02] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Subscribing..." : "Subscribe"}
            </button>

          </div>

        </div>

      </section>


      {/* ================= MAIN FOOTER ================= */}

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-8 sm:py-14 lg:px-10">

        {/* Phones/tablets: everything centred. Brand full width, Information +
            Customer Service side by side, Contact under them, thin dividers
            between rows. Desktop: 4 left-aligned columns. */}
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-4">


          {/* ================= BRAND ================= */}

          <div className="col-span-2 flex flex-col items-center border-b border-gray-200 pb-8 text-center lg:col-span-1 lg:items-start lg:border-0 lg:pb-0 lg:pr-8 lg:text-left">

            {/* OSTIK Logo */}

            <div className="mb-5">

              <img
                src="\OstikLogo\osticLogo2.png" width={600} height={178}
                alt="LOGO"
                className="h-auto w-[130px] object-contain sm:w-[150px]"
              />

            </div>


            {/* Description */}

            <p className="max-w-xs text-sm leading-7 text-gray-500 sm:max-w-sm">

              Smart technology and reliable accessories designed
              to make your everyday digital experience better.

            </p>


            {/* Social media */}

            <div className="mt-6 flex items-center justify-center gap-3 lg:justify-start">


              {/* Facebook */}

              <a
                href="#"
                aria-label="Facebook"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-gray-200 text-gray-600 transition hover:border-[#00ff03] hover:text-[#00ff03]"
              >
                <FaFacebookF size={15} />
              </a>


              {/* Instagram */}

              <a
                href="https://www.instagram.com/ostik_india/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-gray-200 text-gray-600 transition hover:border-[#00ff03] hover:text-[#00ff03]"
              >
                <FaInstagram size={16} />
              </a>


              {/* YouTube */}

              <a
                href="#"
                aria-label="YouTube"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-gray-200 text-gray-600 transition hover:border-[#00ff03] hover:text-[#00ff03]"
              >
                <FaYoutube size={17} />
              </a>


              {/* Twitter */}

              <a
                href="#"
                aria-label="Twitter"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-gray-200 text-gray-600 transition hover:border-[#00ff03] hover:text-[#00ff03]"
              >
                <FaTwitter size={15} />
              </a>

            </div>

          </div>



          {/* ================= INFORMATION ================= */}

          <div className="text-center lg:text-left">

            <h3 className="mb-5 text-base font-bold text-[#171a1a]">
              Information
            </h3>


            <ul className="space-y-3 text-sm text-gray-500">

              <li>
                <a
                  href="/offers"
                  className="transition hover:text-[#00ff03]"
                >
                  Offers
                </a>
              </li>

              <li>
                <a
                  href="/products"
                  className="transition hover:text-[#00ff03]"
                >
                  Products
                </a>
              </li>

              <li>
                <a
                  href="/about"
                  className="transition hover:text-[#00ff03]"
                >
                  About Us
                </a>
              </li>

              <li>
                <a
                  href="/contact"
                  className="transition hover:text-[#00ff03]"
                >
                  Contact Us
                </a>
              </li>

            </ul>

          </div>



          {/* ================= CUSTOMER SERVICE ================= */}

          <div className="text-center lg:text-left">

            <h3 className="mb-5 text-base font-bold text-[#171a1a]">
              Customer Service
            </h3>


            <ul className="space-y-3 text-sm text-gray-500">

              <li>
                <a
                  href="/profile"
                  className="transition hover:text-[#00ff03]"
                >
                  My Account
                </a>
              </li>

              <li>
                <a
                  href="/orders"
                  className="transition hover:text-[#00ff03]"
                >
                  Track Order
                </a>
              </li>

              <li>
                <a
                  href="/shippingPolicy"
                  className="transition hover:text-[#00ff03]"
                >
                  Shipping Policy
                </a>
              </li>

              <li>
                <a
                  href="/return&refund"
                  className="transition hover:text-[#00ff03]"
                >
                  Returns & Refunds
                </a>
              </li>

            </ul>

          </div>



          {/* ================= CONTACT ================= */}

          <div className="col-span-2 flex flex-col items-center border-t border-gray-200 pt-8 text-center lg:col-span-1 lg:items-start lg:border-0 lg:pt-0 lg:text-left">

            <h3 className="mb-5 text-base font-bold text-[#171a1a]">
              Contact Us
            </h3>


            <div className="flex flex-col items-start gap-4 text-left text-sm text-gray-500">


              {/* Address */}

              <div className="flex items-start gap-3">

                <MapPin
                  size={18}
                  className="mt-0.5 shrink-0 text-[#00ff03]"
                />

                <p className="leading-6">

                  OSTIK Electronics
                  <br />
                  Kerala, India

                </p>

              </div>


              {/* Phone */}

              <div className="flex items-center gap-3">

                <Phone
                  size={17}
                  className="shrink-0 text-[#00ff03]"
                />

                <a
                  href="tel:+918590497358"
                  className="hover:text-[#00ff03]"
                >
                  +91 85904 97358
                </a>

              </div>


              {/* Email */}

              <div className="flex items-center gap-3">

                <Mail
                  size={17}
                  className="shrink-0 text-[#00ff03]"
                />

                <a
                  href="mailto:support@ostik.com"
                  className="hover:text-[#00ff03]"
                >
                  support@ostik.in
                </a>

              </div>

            </div>

          </div>

        </div>



        {/* ================= BOTTOM ================= */}

        <div className="mt-12 border-t border-gray-200 pt-6">

          <div className="flex flex-col items-center gap-5 text-center text-sm text-gray-500 md:flex-row md:justify-between md:text-left">


            {/* Policies */}

            <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 md:justify-start">

              <a
                href="/privacy-policy"
                className="transition hover:text-[#76B900]"
              >
                Privacy Policy
              </a>

              <a
                href="/terms"
                className="transition hover:text-[#76B900]"
              >
                Terms of Service
              </a>

              <a
                href="/refund-policy"
                className="transition hover:text-[#76B900]"
              >
                Refund Policy
              </a>

            </div>


            {/* Copyright */}

            <p>
              © {new Date().getFullYear()} OSTIK. All rights reserved.
            </p>

          </div>

        </div>

      </div>



      {/* ================= BACK TO TOP ================= */}

      <button
        onClick={scrollToTop}
        aria-label="Back to top"
        className="fixed bottom-4 right-4 z-50 flex h-10 w-10 items-center justify-center rounded-full bg-[#00ff03] text-[#00000] shadow-lg transition hover:bg-[#00cc02] sm:bottom-6 sm:right-6 sm:h-11 sm:w-11"
      >

        <ArrowUp size={18} />

      </button>

    </footer>
  );
};


export default Footer;