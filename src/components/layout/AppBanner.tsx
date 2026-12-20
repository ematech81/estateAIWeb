// Replace with the real listing once the app is published, or set
// NEXT_PUBLIC_PLAY_STORE_URL in Vercel.
const PLAY_STORE_URL =
  process.env.NEXT_PUBLIC_PLAY_STORE_URL ?? 'https://play.google.com/store/apps/details?id=ng.com.estateai.app';

export function AppBanner() {
  return (
    <a
      href={PLAY_STORE_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="flex w-full flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-trust-blue-900 px-4 py-2 text-center text-white"
    >
      <span className="material-symbols-outlined text-[20px] text-growth-emerald-500">smartphone</span>
      <span className="label-sm sm:text-label-md">Download the EstateAI mobile app for a seamless experience</span>
      <span className="label-sm rounded-full bg-growth-emerald-500 px-3 py-1 font-bold">Get it on Google Play</span>
    </a>
  );
}
