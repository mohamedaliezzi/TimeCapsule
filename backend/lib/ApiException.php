<?php

class ApiException extends RuntimeException
{
    protected int $statusCode = 500;
    protected ?array $errors = null;

    public function __construct(string $message, int $statusCode = 500, ?array $errors = null)
    {
        parent::__construct($message);
        $this->statusCode = $statusCode;
        $this->errors = $errors;
    }

    public function statusCode(): int
    {
        return $this->statusCode;
    }

    public function errors(): ?array
    {
        return $this->errors;
    }
}

class AuthException extends ApiException
{
    public function __construct(string $message = 'Authentication required', ?array $errors = null)
    {
        parent::__construct($message, 401, $errors);
    }
}

class ValidationException extends ApiException
{
    public function __construct(string $message = 'Validation failed', ?array $errors = null)
    {
        parent::__construct($message, 422, $errors ?? []);
    }
}

class NotFoundException extends ApiException
{
    public function __construct(string $message = 'Resource not found', ?array $errors = null)
    {
        parent::__construct($message, 404, $errors);
    }
}

class ConflictException extends ApiException
{
    public function __construct(string $message = 'Conflict', ?array $errors = null)
    {
        parent::__construct($message, 409, $errors);
    }
}
