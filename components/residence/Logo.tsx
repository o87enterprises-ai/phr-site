import Image from "next/image";

/** STUB: the only place the logo is drawn. Swap in the refined one here. */
export function Logo() {
  return (
    <>
      <Image src="/residence/emblem.png" alt="" width={170} height={160} priority />
      <Image src="/residence/wordmark.png" alt="" width={492} height={96} priority />
    </>
  );
}
