export function UnqualifiedScreen() {
  return (
    <main
      aria-labelledby="unqualified-heading"
      className="safe-modal-overlay flex min-h-screen min-h-dvh w-full items-center justify-center bg-white text-center"
    >
      <div className="mx-auto max-w-md px-2">
        <h1
          id="unqualified-heading"
          className="text-2xl leading-snug font-bold tracking-tight text-navy sm:text-[28px]"
          style={{ textWrap: 'balance' }}
        >
          Thank You for Your Interest
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#4b5563] sm:text-[15px]">
          However, this property does not match your requirements.
        </p>
      </div>
    </main>
  );
}
