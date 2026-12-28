import { ImgHTMLAttributes } from 'react';

export default function BrandMark(props: ImgHTMLAttributes<HTMLImageElement>) {
    const { className, ...rest } = props;
    return (
        <img
            src="/images/logo.png"
            alt="Aerobics & Fitness Center"
            className={`${className ?? ''} rounded object-cover`.trim()}
            {...rest}
        />
    );
}
