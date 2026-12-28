import Modal from '@/Components/Modal';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { Camera, CameraOff, ScanLine } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

const FORMATS = [
    BarcodeFormat.QR_CODE,
    BarcodeFormat.DATA_MATRIX,
    BarcodeFormat.PDF_417,
    BarcodeFormat.AZTEC,
    BarcodeFormat.CODE_128,
    BarcodeFormat.CODE_39,
    BarcodeFormat.CODE_93,
    BarcodeFormat.CODABAR,
    BarcodeFormat.EAN_13,
    BarcodeFormat.EAN_8,
    BarcodeFormat.UPC_A,
    BarcodeFormat.UPC_E,
    BarcodeFormat.ITF,
];

interface Props {
    show: boolean;
    onClose: () => void;
    onResult: (text: string, format: string) => void;
}

export default function QrScannerModal({ show, onClose, onResult }: Props) {
    const videoRef = useRef<HTMLVideoElement>(null);
    const controlsRef = useRef<{ stop: () => void } | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [starting, setStarting] = useState(true);

    useEffect(() => {
        if (!show || !videoRef.current) {
            return;
        }

        setError(null);
        setStarting(true);

        const hints = new Map();
        hints.set(DecodeHintType.POSSIBLE_FORMATS, FORMATS);
        const reader = new BrowserMultiFormatReader(hints);
        let done = false;

        reader
            .decodeFromVideoDevice(undefined, videoRef.current, (result) => {
                if (result && !done) {
                    done = true;
                    onResult(result.getText(), result.getBarcodeFormat().toString());
                    onClose();
                }
            })
            .then((controls) => {
                controlsRef.current = controls;
                setStarting(false);
            })
            .catch((err) => {
                setStarting(false);
                setError(
                    err?.name === 'NotAllowedError'
                        ? 'Camera permission denied. Allow camera access and try again.'
                        : 'Could not start the camera. Check that no other app is using it.',
                );
            });

        return () => {
            done = true;
            controlsRef.current?.stop();
            controlsRef.current = null;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [show]);

    return (
        <Modal show={show} onClose={onClose} maxWidth="md">
            <div className="p-5">
                <div className="mb-4 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand/10 text-brand dark:bg-night-primary/15 dark:text-night-primary">
                            <ScanLine className="h-5 w-5" />
                        </span>
                        <div>
                            <h3 className="font-headline text-title-md text-ink dark:text-night-ink">
                                Scan member card
                            </h3>
                            <p className="text-body-sm text-ink-variant dark:text-night-variant">
                                Point the camera at the QR code or barcode
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-lg p-2 text-ink-variant transition-colors hover:bg-surface-low hover:text-ink dark:text-night-variant dark:hover:bg-night-700 dark:hover:text-night-ink"
                        aria-label="Close scanner"
                    >
                        <CameraOff className="h-5 w-5" />
                    </button>
                </div>

                <div className="relative overflow-hidden rounded-xl bg-black">
                    <video
                        ref={videoRef}
                        className="aspect-[4/3] w-full object-cover"
                        muted
                        playsInline
                    />
                    {!error && (
                        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                            <div className="h-40 w-40 rounded-lg border-2 border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
                        </div>
                    )}
                    {starting && !error && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-body-sm text-white">
                            Starting camera…
                        </div>
                    )}
                    {error && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/80 px-6 text-center">
                            <Camera className="h-8 w-8 text-white/60" />
                            <p className="text-body-sm text-white/90">{error}</p>
                        </div>
                    )}
                </div>

                <p className="mt-3 text-center text-body-sm text-ink-variant dark:text-night-variant">
                    The camera stops automatically once a code is detected.
                </p>
            </div>
        </Modal>
    );
}
