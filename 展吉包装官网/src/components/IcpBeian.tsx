import { ICP_NUMBER, ICP_URL } from '../data/contact';

type IcpBeianProps = {
  className?: string;
};

/** 工信部要求的页脚备案号，百度审核也会核对。 */
export default function IcpBeian({ className = '' }: IcpBeianProps) {
  return (
    <a
      href={ICP_URL}
      target="_blank"
      rel="noreferrer"
      className={`hover:text-gold transition-colors ${className}`.trim()}
    >
      {ICP_NUMBER}
    </a>
  );
}
