import { Link } from "react-router-dom";
import {
  Info,
  BatteryCharging,
  PlugZap,
  Car,
  Package,
  Truck,
  RefreshCcw,
  ShieldCheck,
  Sparkles,
  Mail,
  Phone,
  MapPin,
} from "lucide-react";

const categories = [
  {
    icon: PlugZap,
    title: "Chargers",
    text: "Fast, dependable chargers for your phone, tablet and everyday devices.",
    to: "/chargers",
  },
  {
    icon: BatteryCharging,
    title: "Power Banks",
    text: "Portable power that keeps you charged at work, on trips and on the move.",
    to: "/power-banks",
  },
  {
    icon: Car,
    title: "In Car",
    text: "Car chargers and accessories built for the road.",
    to: "/in-car",
  },
  {
    icon: Package,
    title: "Bundles & Offers",
    text: "Combo packs and deals that give you more value per order.",
    to: "/bundles",
  },
];

const promises = [
  {
    icon: Truck,
    title: "Delivery across India",
    text: "Orders usually reach you in 4 to 8 days, with tracking from your Orders page.",
  },
  {
    icon: RefreshCcw,
    title: "Easy returns & exchanges",
    text: "Request a return or exchange for an eligible item right from your order.",
  },
  {
    icon: ShieldCheck,
    title: "Secure shopping",
    text: "Safe checkout and account protection, so you can shop with confidence.",
  },
  {
    icon: Sparkles,
    title: "Ostik AI assistant",
    text: "Not sure what to buy? Ask Ostik AI for help finding the right product.",
  },
];

const About = () => {
  return (
    <div className="min-h-screen bg-[#fafafa] text-gray-800">
      {/* ================= HERO ================= */}
      <section className="border-b border-gray-200 bg-gradient-to-br from-[#f3faeb] via-white to-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="max-w-3xl">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#d8ebc5] bg-white px-4 py-2 text-sm font-medium text-[#808080] shadow-sm">
              <Info size={16} />
              About Ostik
            </div>

            <h1 className="text-3xl font-bold leading-tight text-black sm:text-4xl lg:text-5xl">
              Smart accessories for your everyday digital life
            </h1>

            <p className="mt-5 text-base leading-7 text-gray-600 sm:text-lg">
              Ostik makes smart technology and reliable accessories designed to
              make your everyday digital experience better. From fast chargers
              to power banks and in-car gear, we focus on products that simply
              work, every day.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/products"
                className="rounded-full bg-[#00ff03] px-6 py-3 text-sm font-semibold text-black transition hover:bg-[#00c800] hover:text-white"
              >
                Shop products
              </Link>
              <Link
                to="/contact"
                className="rounded-full border border-gray-300 bg-white px-6 py-3 text-sm font-semibold text-gray-800 transition hover:border-black"
              >
                Contact us
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ================= WHAT WE SELL ================= */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <h2 className="text-2xl font-bold text-black sm:text-3xl">What we offer</h2>
        <p className="mt-2 text-sm text-gray-500 sm:text-base">
          Everything you need to keep your devices powered.
        </p>

        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map(({ icon: Icon, title, text, to }) => (
            <Link
              key={title}
              to={to}
              className="group rounded-2xl border border-gray-200 bg-white p-6 transition hover:-translate-y-0.5 hover:border-[#00ff03] hover:shadow-md"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#f3faeb] text-[#5aa800]">
                <Icon size={22} />
              </span>
              <h3 className="mt-4 text-lg font-semibold text-black">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-gray-500">{text}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* ================= WHY OSTIK ================= */}
      <section className="border-y border-gray-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold text-black sm:text-3xl">Why shop with Ostik</h2>

          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {promises.map(({ icon: Icon, title, text }) => (
              <div key={title}>
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black text-[#00ff03]">
                  <Icon size={20} />
                </span>
                <h3 className="mt-4 text-base font-semibold text-black">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-gray-500">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================= CONTACT ================= */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="rounded-2xl bg-black px-6 py-10 text-white sm:px-10">
          <h2 className="text-2xl font-bold sm:text-3xl">Get in touch</h2>
          <p className="mt-2 text-sm text-gray-300 sm:text-base">
            Questions about a product or an order? We're happy to help.
          </p>

          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-3">
            <a href="tel:+918590497358" className="flex items-center gap-3 hover:text-[#00ff03]">
              <Phone size={18} className="text-[#00ff03]" />
              <span className="text-sm">+91 85904 97358</span>
            </a>
            <a href="mailto:support@ostik.in" className="flex items-center gap-3 hover:text-[#00ff03]">
              <Mail size={18} className="text-[#00ff03]" />
              <span className="text-sm">support@ostik.in</span>
            </a>
            <div className="flex items-center gap-3">
              <MapPin size={18} className="text-[#00ff03]" />
              <span className="text-sm">Kerala, India</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default About;
