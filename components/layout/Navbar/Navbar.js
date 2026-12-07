import styles from "./Navbar.module.scss";
import Logo from "../Logo/Logo";
import Button from "../../ui/Button/Button";

export default function Navbar() {
  return (
    <div className={styles.navbar}>
      <Logo />
      <Button href="/"> Create store </Button>
    </div>
  );
}
