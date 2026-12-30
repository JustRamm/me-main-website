const MascotEmptyState = ({ title, subtitle, compact = false }) => {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center ${
        compact ? "py-6 px-4" : "py-10 px-6"
      }`}
    >
      <div className="relative mb-3">
        <div className="absolute inset-0 rounded-full bg-[#ffdb5b]/25 blur-xl scale-110" />
        <img
          src="/brand/person.svg"
          alt=""
          aria-hidden="true"
          className={`relative ${
            compact ? "w-16 h-16" : "w-24 h-24"
          } object-contain drop-shadow-sm select-none`}
          draggable={false}
        />
      </div>
      <p
        className={`font-semibold text-[#461711] ${
          compact ? "text-sm" : "text-base"
        }`}
      >
        {title}
      </p>
      {subtitle && (
        <p className="text-xs sm:text-sm text-[#6f544b] mt-1 max-w-xs">
          {subtitle}
        </p>
      )}
    </div>
  );
};

export default MascotEmptyState;
