import Image from "next/image";

export default function Icon({ name, size = 16 }) {
  return <Image src={`/icons/${name}.svg`} alt="" width={size} height={size} />;
}
