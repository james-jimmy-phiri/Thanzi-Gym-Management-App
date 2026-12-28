<?php

namespace App\Mail;

use App\Models\GymProfile;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class MemberCredentialsMail extends Mailable
{
    use Queueable, SerializesModels;

    public string $gymName;

    public function __construct(
        public string $memberName,
        public string $email,
        public string $defaultPassword,
        public string $loginUrl,
    ) {
        $this->gymName = GymProfile::current()->name ?? 'Thanzi Gym';
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "Your {$this->gymName} login credentials",
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.member-credentials',
        );
    }
}
