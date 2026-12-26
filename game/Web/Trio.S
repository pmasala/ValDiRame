.section .rodata.troupePack,"",@
.globl troupePack
.type troupePack,@object
.p2align 2
troupePack:
.incbin "Web/Trio.bin"
.size troupePack, .-troupePack
