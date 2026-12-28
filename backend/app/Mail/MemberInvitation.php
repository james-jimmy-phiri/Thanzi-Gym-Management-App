<?php

namespace App\Mail;

use App\Models\GymProfile;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class MemberInvitation extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public string $inviteUrl,
        public string $inviteeEmail,
    ) {}

    public function envelope(): Envelope
    {
        $gym = GymProfile::current();

        return new Envelope(
            subject: "You're invited to join {$gym->name}",
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.member-invitation',
            with: ['gym' => GymProfile::current()],
        );
    }
}
